// How much of the per-run subrequest budget each scheduled stage spends (#trcrn).
//
// Why it exists: on 2026-11-29 every test cron run hit Cloudflare's "Too many
// subrequests by single Worker invocation" partway through. The stages share ONE
// invocation, so whichever stage happens to come last is the one that fails, and
// the last of all is the heartbeat's own write: the row that should have said what
// happened read "stages not yet reported" for hours, and nothing said why.
// (docs/decisions/2026-11-29-worker-cron-dies.md)
//
// It counts calls to the global fetch made during the run. That is a FLOOR, not an
// exact figure: a library holding its own reference to fetch is not seen, and the
// in-process hand-off to the Next handler (openNext.fetch) is not a subrequest at
// all. Bindings (mail, KV) are not counted by Cloudflare against this limit either.

// THE CEILING (#stkjb t8). Inside a run, a call past SUBREQUEST_LIMIT - SUBREQUEST_RESERVE is refused here, with
// words, rather than left to Cloudflare to refuse whatever comes last, which was the heartbeat's own finishing write.
// The stage that asked fails and says so; the finishing write runs through exempt(). The ceiling is scoped to the run's
// own async context, so a web request served by the same isolate while the cron runs is counted but never refused.
import { AsyncLocalStorage } from "node:async_hooks";

// Workers Free plan: 50 subrequests per invocation. Not raised here: the paid plan
// is ruled out (zero ongoing cost), and the free plan cannot configure it.
export const SUBREQUEST_LIMIT = 50;

// Kept back for the heartbeat's finishing write, and as margin for what the count cannot see (it is a floor; a
// redirect is one call here and two to Cloudflare).
export const SUBREQUEST_RESERVE = 5;

const inRun = new AsyncLocalStorage();

/** Wraps globalThis.fetch for one scheduled run. Never throws; call stop() when the run ends. */
export function meterSubrequests() {
  const original = globalThis.fetch;
  let used = 0;
  const spent = [];
  let mark = 0;
  let stopped = false;
  const counted = (...args) => {
    // `stopped`: a library may keep a reference to this wrapper after the run, and must never be refused then.
    if (!stopped && inRun.getStore() === meter && used >= SUBREQUEST_LIMIT - SUBREQUEST_RESERVE) {
      return Promise.reject(new Error(`subrequest budget spent (${used} of ${SUBREQUEST_LIMIT}): call not made`));
    }
    used += 1;
    return original(...args);
  };
  try {
    globalThis.fetch = counted;
  } catch {
    /* a frozen global: the meter then reads 0, and the summary says so below */
  }
  const meter = {
    get used() {
      return used;
    },
    /** What is left before the reserve. */
    get left() {
      return SUBREQUEST_LIMIT - SUBREQUEST_RESERVE - used;
    },
    /** Records what the stage just finished spent. */
    stage(name) {
      spent.push(`${name} ${used - mark}`);
      mark = used;
    },
    /** "subrequests: heartbeat 1, status-alerts 9, ... = 31 of 50 (a floor)" */
    summary() {
      return `subrequests: ${spent.join(", ")} = ${used} of ${SUBREQUEST_LIMIT} (a floor)`;
    },
    /** Runs `fn` with the ceiling applied. */
    run(fn) {
      return inRun.run(meter, fn);
    },
    /** For the finishing write only: counted, never refused. */
    exempt(fn) {
      return inRun.exit(fn);
    },
    stop() {
      stopped = true;
      try {
        if (globalThis.fetch === counted) globalThis.fetch = original;
        if (globalThis[METER_KEY] === meter) delete globalThis[METER_KEY];
      } catch {
        /* nothing to restore */
      }
    },
  };
  // Published for the run so a stage handed to the Next app in-process (the calendar sweep) can read what is left and
  // stop early (src/lib/subrequest-budget.ts). Removed by stop().
  try {
    globalThis[METER_KEY] = meter;
  } catch {
    /* the app then sees no budget and runs as a manual call would; the Worker still guards around it */
  }
  return meter;
}

/** Shared with src/lib/subrequest-budget.ts, which reads the meter while a cron run lasts. */
export const METER_KEY = Symbol.for("worker.subrequests");

/**
 * Which of the two contended groups goes first on this tick (#7dicq): the calendar sweep, or translations with label
 * drafts. They alternate, so neither can be the one starved on every tick: whichever goes second this tick goes first
 * on the next. Ticks are counted in steps of the cron's own interval, so it still alternates if the interval changes.
 */
export function sweepGoesFirst(scheduledTime, cron) {
  const step = Number(/^\*\/(\d+)\s/.exec(cron ?? "")?.[1]) || 15;
  return Math.floor(scheduledTime / (step * 60_000)) % 2 === 0;
}
