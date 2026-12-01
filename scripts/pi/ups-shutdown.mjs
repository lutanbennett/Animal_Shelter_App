#!/usr/bin/env node
// Shut the Pi down cleanly while the UPS battery still has something left (#upsdn).
//
//   node scripts/pi/ups-shutdown.mjs            run as a daemon (what the service does)
//   node scripts/pi/ups-shutdown.mjs --once     one reading, print the decision, exit 0; NEVER shuts down
//   node scripts/pi/ups-shutdown.mjs --dry-run  the real loop, logging and all, but NEVER shuts down
//
// WHY THIS EXISTS, AND WHY IT DOES NOT USE battery.charge.
// NUT's own upsmon shuts a machine down on battery.charge.low / battery.runtime.low. On THIS unit
// both are arithmetic on an estimator that was measured lying, badly, on 2026-12-01: an hour into a
// real mains cut it reported 95% and 57 minutes left. Twenty seconds after the mains came back the
// same reading said 40%, then climbed 40 -> 49 -> 52 -> 55 -> 58 and stopped. A battery does not
// gain 18 points in four minutes, so the climb was the estimator recovering and the true state was
// about 58%: the reading runs roughly 35 points OPTIMISTIC under load. A shutdown armed at 10%
// would therefore fire long after the battery had actually collapsed, or never.
//
// battery.voltage, measured over the same hour, never contradicted itself: 27.4 floating, 25.4 as
// the load came on, 25.0 after an hour, 26.2 recovering on charge. So voltage is the trigger here,
// and battery.charge IS NOT READ AT ALL by the decision below. It is written to the log as a
// record, labelled, and nothing more. Do not "simplify" it back into the decision.
//
// TWO TRIGGERS, WHICHEVER COMES FIRST, because each covers the other's blind spot:
//   voltage  - catches a battery that is weaker, older or started part-charged, and is the only
//              signal that still means anything once the pack is genuinely sagging.
//   elapsed  - catches a NUT that has stopped answering mid-cut, when there is no voltage to read
//              but the clock is still true. The measured hold-up on 2026-12-01 was about two hours.
// The UPS's own LB (low battery) flag is honoured too: it is a flag the unit raises, not a number
// the estimator computes, and src/lib/status/ups.ts already treats it as the serious signal.
//
// WHAT IT WILL NOT DO. It never shuts down because a reading is MISSING: an unreadable UPS is
// logged, not acted on, and only the elapsed clock can still fire. It never shuts down twice. It
// does not tell the UPS to cut its own output afterwards (NUT's killpower), which is a separate
// decision and is off on this unit (driver.flag.allow_killpower: 0).
//
// Thresholds come from the environment so they can be tuned without a release; the service file
// carries the defaults and docs/decisions/2026-12-01-ups-shutdown-on-voltage.md says where each
// number came from. THE VOLTAGE DEFAULT IS NOT A MEASURED FIGURE: see that file before trusting it.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { execFile } from "node:child_process";
import { NUT_UPS_NAME, readNutVars } from "../../src/lib/status/ups.ts";
import { runMain } from "../lib/exit.mjs";

const argv = process.argv.slice(2);
const has = (n) => argv.includes(n);
const arg = (n, d) => {
  const i = argv.indexOf(n);
  return i > -1 && argv[i + 1] !== undefined ? argv[i + 1] : d;
};

const numEnv = (name, fallback) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    console.error(`ups-shutdown: ${name}=${JSON.stringify(raw)} is not a number; using ${fallback}`);
    return fallback;
  }
  return n;
};

export const LIMITS = {
  /** Volts at or below which the Pi is shut down. 24 V nominal pack, two 12 V sealed lead-acid in series. */
  shutdownVolts: numEnv("UPS_SHUTDOWN_VOLTS", 23.5),
  /** Volts at or below which it starts saying so, loudly, in the log. */
  warnVolts: numEnv("UPS_WARN_VOLTS", 24.3),
  /** Minutes on battery after which the Pi is shut down whatever the voltage says. */
  shutdownMinutes: numEnv("UPS_SHUTDOWN_MINUTES", 90),
  /** Minutes on battery after which it starts saying so. */
  warnMinutes: numEnv("UPS_WARN_MINUTES", 60),
};

const POLL_SECONDS = numEnv("UPS_POLL_SECONDS", 20);
const VOLT_LOG = process.env.UPS_VOLT_LOG || "/var/log/ups-voltage.csv";
const STATUS_FILE = process.env.UPS_STATUS_FILE || "/var/lib/ups-shutdown/status.json";
const SHUTDOWN_CMD = process.env.UPS_SHUTDOWN_CMD || "/usr/bin/systemctl poweroff";

/** ups.status is a space-separated flag list: OL on mains, OB on battery, LB low battery, CHRG charging. */
export function parseFlags(status) {
  return new Set(String(status ?? "").trim().split(/\s+/).filter(Boolean));
}

/**
 * The whole decision, as a pure function so it can be tested without a UPS, a clock or a Pi.
 *
 * `voltage` is null when it could not be read. `secondsOnBattery` is 0 when on mains. Returns the
 * FIRST rule that matches, so a shutdown reason always wins over a warning reason.
 *
 * battery.charge is deliberately not a parameter. If you are about to add it, read the header.
 */
export function decide({ flags, voltage, secondsOnBattery, limits = LIMITS }) {
  const onBattery = flags.has("OB") || flags.has("DISCHRG");
  if (!onBattery) return { action: "none", why: "on mains" };

  const mins = Math.floor(secondsOnBattery / 60);
  if (flags.has("LB")) {
    return { action: "shutdown", why: "the UPS raised its own low-battery flag (LB)" };
  }
  if (voltage !== null && voltage <= limits.shutdownVolts) {
    return { action: "shutdown", why: `battery is at ${voltage} V, at or below the ${limits.shutdownVolts} V floor` };
  }
  if (secondsOnBattery >= limits.shutdownMinutes * 60) {
    return {
      action: "shutdown",
      why: voltage === null
        ? `${mins} min on battery, at or past the ${limits.shutdownMinutes} min backstop, and the UPS cannot be read`
        : `${mins} min on battery, at or past the ${limits.shutdownMinutes} min backstop (battery still reads ${voltage} V)`,
    };
  }
  if (voltage !== null && voltage <= limits.warnVolts) {
    return { action: "warn", why: `battery is at ${voltage} V, nearing the ${limits.shutdownVolts} V floor` };
  }
  if (secondsOnBattery >= limits.warnMinutes * 60) {
    return { action: "warn", why: `${mins} min on battery, nearing the ${limits.shutdownMinutes} min backstop` };
  }
  return {
    action: "none",
    why: `on battery ${mins} min${voltage === null ? ", voltage unreadable" : `, battery ${voltage} V`}`,
  };
}

const numOrNull = (v) => {
  if (v === undefined) return null;
  const n = Number(String(v).trim());
  return String(v).trim() !== "" && Number.isFinite(n) ? n : null;
};

/** One reading, or an explanation. Never throws. */
async function read() {
  try {
    const vars = await readNutVars();
    return {
      ok: true,
      status: vars.get("ups.status")?.trim() ?? null,
      voltage: numOrNull(vars.get("battery.voltage")),
      // Logged as a record only. NOT used to decide anything; it was measured lying. See the header.
      chargeUnreliable: numOrNull(vars.get("battery.charge")),
      runtimeEstimate: numOrNull(vars.get("battery.runtime")),
    };
  } catch (err) {
    return { ok: false, why: err instanceof Error ? err.message : String(err) };
  }
}

const writeQuietly = (file, write) => {
  try {
    mkdirSync(dirname(file), { recursive: true });
    write();
  } catch (err) {
    // A log or status file we cannot write must never stop the watcher doing its actual job.
    console.error(`ups-shutdown: could not write ${file}: ${err instanceof Error ? err.message : String(err)}`);
  }
};

/**
 * One line per poll WHILE ON BATTERY, so the next real cut leaves a measured discharge curve and
 * the voltage floor above can stop being an inherited default. Header written once per run.
 */
let loggedHeader = false;
function logSample(reading, secondsOnBattery, decision) {
  writeQuietly(VOLT_LOG, () => {
    const head = loggedHeader ? "" : "when,seconds_on_battery,volts,status,charge_unreliable,runtime_estimate_s,action,why\n";
    loggedHeader = true;
    const row = [
      new Date().toISOString(),
      secondsOnBattery,
      reading.voltage ?? "",
      JSON.stringify(reading.status ?? ""),
      reading.chargeUnreliable ?? "",
      reading.runtimeEstimate ?? "",
      decision.action,
      JSON.stringify(decision.why),
    ].join(",");
    appendFileSync(VOLT_LOG, head + row + "\n");
  });
}

/** So "is it running, and what does it think?" is answerable without reading a log. */
function writeStatus(body) {
  writeQuietly(STATUS_FILE, () => writeFileSync(STATUS_FILE, JSON.stringify(body, null, 1) + "\n"));
}

function orderShutdown(why) {
  const [cmd, ...args] = SHUTDOWN_CMD.split(/\s+/).filter(Boolean);
  console.error(`ups-shutdown: SHUTTING DOWN — ${why}. Running: ${SHUTDOWN_CMD}`);
  // No shell: the command is an argv array, so nothing in the environment is interpreted.
  execFile(cmd, args, (err) => {
    if (err) console.error(`ups-shutdown: the shutdown command failed: ${err.message}`);
  });
}

export async function main() {
  const once = has("--once");
  const dryRun = has("--dry-run");
  const pollMs = Math.max(1, Number(arg("--poll-seconds", POLL_SECONDS))) * 1000;

  console.log(
    `ups-shutdown: watching NUT unit "${NUT_UPS_NAME}" every ${pollMs / 1000}s. ` +
      `Shut down at or below ${LIMITS.shutdownVolts} V, or after ${LIMITS.shutdownMinutes} min on battery. ` +
      `battery.charge is not used.${dryRun ? " DRY RUN: nothing will be shut down." : ""}`,
  );

  /** When the present mains cut began, or null while on mains. */
  let offSince = null;
  let consecutiveFailures = 0;
  let ordered = false;

  for (;;) {
    const reading = await read();
    const now = Date.now();

    if (reading.ok) {
      consecutiveFailures = 0;
      const flags = parseFlags(reading.status);
      const onBattery = flags.has("OB") || flags.has("DISCHRG");
      if (onBattery && offSince === null) {
        offSince = now;
        console.error("ups-shutdown: MAINS OFF — the Pi is on the UPS battery.");
      } else if (!onBattery && offSince !== null) {
        const mins = Math.floor((now - offSince) / 60000);
        offSince = null;
        console.log(`ups-shutdown: mains back after ${mins} min on battery.`);
      }
      const secondsOnBattery = offSince === null ? 0 : Math.floor((now - offSince) / 1000);
      const decision = decide({ flags, voltage: reading.voltage, secondsOnBattery });

      if (onBattery) logSample(reading, secondsOnBattery, decision);
      writeStatus({
        at: new Date(now).toISOString(),
        readable: true,
        status: reading.status,
        volts: reading.voltage,
        secondsOnBattery,
        action: decision.action,
        why: decision.why,
        limits: LIMITS,
        note: "battery.charge is recorded but never used to decide; it was measured ~35 points optimistic under load.",
      });

      if (decision.action === "warn") console.error(`ups-shutdown: ${decision.why}`);
      if (once) {
        console.log(`ups-shutdown: --once — ${decision.action}: ${decision.why}`);
        return 0;
      }
      if (decision.action === "shutdown" && !ordered) {
        ordered = true;
        if (dryRun) console.error(`ups-shutdown: DRY RUN — would shut down now: ${decision.why}`);
        else orderShutdown(decision.why);
      }
    } else {
      consecutiveFailures += 1;
      // The clock keeps running: if the mains were off when NUT stopped answering, the backstop is
      // the only thing left, and it must still be able to fire.
      const secondsOnBattery = offSince === null ? 0 : Math.floor((now - offSince) / 1000);
      const flags = offSince === null ? new Set() : new Set(["OB"]);
      const decision = decide({ flags, voltage: null, secondsOnBattery });
      if (consecutiveFailures === 1 || consecutiveFailures % 15 === 0) {
        console.error(
          `ups-shutdown: cannot read the UPS (${reading.why}) — ${consecutiveFailures} in a row.` +
            (offSince === null ? " Last seen on mains, so nothing is being decided." : ` On battery ${Math.floor(secondsOnBattery / 60)} min; only the time backstop can still fire.`),
        );
      }
      writeStatus({
        at: new Date(now).toISOString(),
        readable: false,
        why: reading.why,
        consecutiveFailures,
        secondsOnBattery,
        action: decision.action,
        limits: LIMITS,
      });
      if (once) {
        console.log(`ups-shutdown: --once — could not read the UPS: ${reading.why}`);
        return 0;
      }
      if (decision.action === "shutdown" && !ordered) {
        ordered = true;
        if (dryRun) console.error(`ups-shutdown: DRY RUN — would shut down now: ${decision.why}`);
        else orderShutdown(decision.why);
      }
    }

    await new Promise((r) => setTimeout(r, pollMs));
  }
}

// Imported by its test, run by the service. Only the latter starts the loop.
if (process.argv[1] && process.argv[1].endsWith("ups-shutdown.mjs")) await runMain(main);
