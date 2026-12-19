#!/usr/bin/env node
// Shut the Pi down cleanly while the UPS battery still has something left (#upsdn).
//
//   node scripts/pi/ups-shutdown.mjs                 run as a daemon (what the service does)
//   node scripts/pi/ups-shutdown.mjs --once          one reading, print the decision, exit 0; NEVER shuts down
//   node scripts/pi/ups-shutdown.mjs --dry-run       the real loop, logging and all, but NEVER shuts down
//   node scripts/pi/ups-shutdown.mjs --max-polls 10  stop after 10 readings (with --dry-run, a timed look)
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
//              but the clock is still true.
//              THE 90-MINUTE DEFAULT BELOW IS NOT A MEASURED SAFE MARGIN. It was derived from an
//              "about two hours" hold-up that came off the charge gauge this file refuses to trust.
//              The on-paper figure from the confirmed two-battery pack is 2.5-3 hours, and nobody
//              has ever run this battery down. Corrected 2026-12-19; see the correction at the top
//              of docs/decisions/2026-12-01-ups-shutdown-on-voltage.md. The default is left alone
//              because the trigger question is parked by Lutan, not because 90 is justified.
// The UPS's own LB (low battery) flag is honoured too: it is a flag the unit raises, not a number
// the estimator computes, and src/lib/status/ups.ts already treats it as the serious signal.
//
// WHAT IT WILL NOT DO. It never shuts down because a reading is MISSING: an unreadable UPS is
// logged, not acted on, and only the elapsed clock can still fire. It never shuts down twice. It
// does not tell the UPS to cut its own output afterwards (NUT's killpower), which is a separate
// decision and is off on this unit (driver.flag.allow_killpower: 0).
//
// Every number and path comes from readConfig(), so the whole thing can be driven in a test
// against a fake UPS with a harmless shutdown command. docs/decisions/2026-12-01-ups-shutdown-on-
// voltage.md says where each number came from. THE VOLTAGE FLOOR IS NOT A MEASURED FIGURE: read
// that file before trusting it, and the CSV log is what will let it be measured.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { execFile } from "node:child_process";
import { NUT_HOST, NUT_PORT, NUT_UPS_NAME, readNutVars } from "../../src/lib/status/ups.ts";
import { runMain } from "../lib/exit.mjs";

/** Everything the watcher needs, from the environment and the command line. No module-load reads. */
export function readConfig(env = process.env, argv = []) {
  const has = (n) => argv.includes(n);
  const arg = (n) => {
    const i = argv.indexOf(n);
    return i > -1 && argv[i + 1] !== undefined ? argv[i + 1] : undefined;
  };
  const num = (name, fallback, cliValue) => {
    const raw = cliValue ?? env[name];
    if (raw === undefined || String(raw).trim() === "") return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) {
      console.error(`ups-shutdown: ${name}=${JSON.stringify(raw)} is not a number; using ${fallback}`);
      return fallback;
    }
    return n;
  };
  const cmd = env.UPS_SHUTDOWN_CMD || "/usr/bin/systemctl poweroff";
  return {
    limits: {
      /** Volts at or below which the Pi is shut down. 24 V nominal pack: two 12 V sealed lead-acid in series. */
      shutdownVolts: num("UPS_SHUTDOWN_VOLTS", 23.5),
      /** Volts at or below which it starts saying so, loudly, in the log. */
      warnVolts: num("UPS_WARN_VOLTS", 24.3),
      /** Minutes on battery after which the Pi is shut down whatever the voltage says. */
      shutdownMinutes: num("UPS_SHUTDOWN_MINUTES", 90),
      /** Minutes on battery after which it starts saying so. */
      warnMinutes: num("UPS_WARN_MINUTES", 60),
    },
    pollMs: Math.max(1, num("UPS_POLL_SECONDS", 20, arg("--poll-seconds"))) * 1000,
    maxPolls: arg("--max-polls") === undefined ? Infinity : Math.max(1, Number(arg("--max-polls"))),
    once: has("--once"),
    dryRun: has("--dry-run"),
    voltLog: env.UPS_VOLT_LOG || "/var/log/ups-voltage.csv",
    statusFile: env.UPS_STATUS_FILE || "/var/lib/ups-shutdown/status.json",
    /** argv, never a shell string, so nothing in the environment is interpreted. */
    shutdownArgv: cmd.split(/\s+/).filter(Boolean),
    nut: { host: env.UPS_NUT_HOST || NUT_HOST, port: Number(env.UPS_NUT_PORT || NUT_PORT), ups: env.UPS_NUT_NAME || NUT_UPS_NAME },
  };
}

/** ups.status is a space-separated flag list: OL on mains, OB on battery, LB low battery, CHRG charging. */
export function parseFlags(status) {
  return new Set(String(status ?? "").trim().split(/\s+/).filter(Boolean));
}

export const isOnBattery = (flags) => flags.has("OB") || flags.has("DISCHRG");

/**
 * The whole decision, as a pure function so it can be tested without a UPS, a clock or a Pi.
 *
 * `voltage` is null when it could not be read. `secondsOnBattery` is 0 when on mains. Returns the
 * FIRST rule that matches, so a shutdown reason always wins over a warning reason.
 *
 * battery.charge is deliberately not a parameter. If you are about to add it, read the header.
 */
export function decide({ flags, voltage, secondsOnBattery, limits }) {
  if (!isOnBattery(flags)) return { action: "none", why: "on mains" };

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
export async function readUps(nut) {
  try {
    const vars = await readNutVars(nut);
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
 * the voltage floor can stop being an inherited default. The header is written once per run.
 */
function logSample(config, state, reading, secondsOnBattery, decision) {
  writeQuietly(config.voltLog, () => {
    const head = state.loggedHeader ? "" : "when,seconds_on_battery,volts,status,charge_unreliable,runtime_estimate_s,action,why\n";
    state.loggedHeader = true;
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
    appendFileSync(config.voltLog, head + row + "\n");
  });
}

/** So "is it running, and what does it think?" is answerable without reading a log. */
function writeStatus(config, body) {
  writeQuietly(config.statusFile, () => writeFileSync(config.statusFile, JSON.stringify(body, null, 1) + "\n"));
}

function orderShutdown(config, why, run) {
  const [cmd, ...args] = config.shutdownArgv;
  console.error(`ups-shutdown: SHUTTING DOWN — ${why}. Running: ${config.shutdownArgv.join(" ")}`);
  // No shell: an argv array, so nothing in the environment is interpreted.
  run(cmd, args, (err) => {
    if (err) console.error(`ups-shutdown: the shutdown command failed: ${err.message}`);
  });
}

/**
 * `run` starts the shutdown command and is execFile everywhere but the e2e test, which wraps it so it
 * can wait for the command to exit instead of guessing how long that takes (#upsfl).
 */
export async function main(config = readConfig(process.env, process.argv.slice(2)), { run = execFile } = {}) {
  const { limits } = config;
  console.log(
    `ups-shutdown: watching NUT unit "${config.nut.ups}" at ${config.nut.host}:${config.nut.port} every ${config.pollMs / 1000}s. ` +
      `Shut down at or below ${limits.shutdownVolts} V, or after ${limits.shutdownMinutes} min on battery. ` +
      `battery.charge is not used.${config.dryRun ? " DRY RUN: nothing will be shut down." : ""}`,
  );

  const state = {
    /** When the present mains cut began, or null while on mains. */
    offSince: null,
    consecutiveFailures: 0,
    ordered: false,
    loggedHeader: false,
  };

  for (let poll = 0; poll < config.maxPolls; poll++) {
    const reading = await readUps(config.nut);
    const now = Date.now();

    if (reading.ok) {
      state.consecutiveFailures = 0;
      const flags = parseFlags(reading.status);
      const onBattery = isOnBattery(flags);
      if (onBattery && state.offSince === null) {
        state.offSince = now;
        console.error("ups-shutdown: MAINS OFF — the Pi is on the UPS battery.");
      } else if (!onBattery && state.offSince !== null) {
        console.log(`ups-shutdown: mains back after ${Math.floor((now - state.offSince) / 60000)} min on battery.`);
        state.offSince = null;
      }
      const secondsOnBattery = state.offSince === null ? 0 : Math.floor((now - state.offSince) / 1000);
      const decision = decide({ flags, voltage: reading.voltage, secondsOnBattery, limits });

      if (onBattery) logSample(config, state, reading, secondsOnBattery, decision);
      writeStatus(config, {
        at: new Date(now).toISOString(),
        readable: true,
        status: reading.status,
        volts: reading.voltage,
        secondsOnBattery,
        action: decision.action,
        why: decision.why,
        limits,
        note: "battery.charge is recorded but never used to decide; it was measured ~35 points optimistic under load.",
      });

      if (decision.action === "warn") console.error(`ups-shutdown: ${decision.why}`);
      if (config.once) {
        console.log(`ups-shutdown: --once — ${decision.action}: ${decision.why}`);
        return 0;
      }
      if (decision.action === "shutdown" && !state.ordered) {
        state.ordered = true;
        if (config.dryRun) console.error(`ups-shutdown: DRY RUN — would shut down now: ${decision.why}`);
        else orderShutdown(config, decision.why, run);
      }
    } else {
      state.consecutiveFailures += 1;
      // The clock keeps running: if the mains were off when NUT stopped answering, the backstop is
      // the only thing left, and it must still be able to fire.
      const secondsOnBattery = state.offSince === null ? 0 : Math.floor((now - state.offSince) / 1000);
      const flags = state.offSince === null ? new Set() : new Set(["OB"]);
      const decision = decide({ flags, voltage: null, secondsOnBattery, limits });
      if (state.consecutiveFailures === 1 || state.consecutiveFailures % 15 === 0) {
        console.error(
          `ups-shutdown: cannot read the UPS (${reading.why}) — ${state.consecutiveFailures} in a row.` +
            (state.offSince === null
              ? " Last seen on mains, so nothing is being decided."
              : ` On battery ${Math.floor(secondsOnBattery / 60)} min; only the time backstop can still fire.`),
        );
      }
      writeStatus(config, {
        at: new Date(now).toISOString(),
        readable: false,
        why: reading.why,
        consecutiveFailures: state.consecutiveFailures,
        secondsOnBattery,
        action: decision.action,
        limits,
      });
      if (config.once) {
        console.log(`ups-shutdown: --once — could not read the UPS: ${reading.why}`);
        return 0;
      }
      if (decision.action === "shutdown" && !state.ordered) {
        state.ordered = true;
        if (config.dryRun) console.error(`ups-shutdown: DRY RUN — would shut down now: ${decision.why}`);
        else orderShutdown(config, decision.why, run);
      }
    }

    if (poll + 1 < config.maxPolls) await new Promise((r) => setTimeout(r, config.pollMs));
  }
  return 0;
}

// Imported by its test, run by the service. Only the latter starts the loop.
if (process.argv[1] && /[\\/]ups-shutdown\.mjs$/.test(process.argv[1])) await runMain(main);
