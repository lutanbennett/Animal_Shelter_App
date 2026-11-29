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

// Workers Free plan: 50 subrequests per invocation. Not raised here: the paid plan
// is ruled out (zero ongoing cost), and the free plan cannot configure it.
export const SUBREQUEST_LIMIT = 50;

// Kept back for the writes that report the run: the label-drafts record and the
// heartbeat's finish, plus one spare because the count is a floor.
export const SUBREQUEST_RESERVE = 3;

/** Wraps globalThis.fetch for one scheduled run. Never throws; call stop() when the run ends. */
export function meterSubrequests() {
  const original = globalThis.fetch;
  let used = 0;
  const spent = [];
  let mark = 0;
  const counted = (...args) => {
    used += 1;
    return original(...args);
  };
  try {
    globalThis.fetch = counted;
  } catch {
    /* a frozen global: the meter then reads 0, and the summary says so below */
  }
  return {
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
    stop() {
      try {
        if (globalThis.fetch === counted) globalThis.fetch = original;
      } catch {
        /* nothing to restore */
      }
    },
  };
}
