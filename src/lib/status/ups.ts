/**
 * The UPS tile's reader and judgement (backlog #gvnrr, piece 4;
 * docs/decisions/2026-11-29-ups-status-tile.md).
 *
 * The UPS is a Syndome ECO II 1500 on a USB lead to the Pi, read by NUT
 * (Network UPS Tools). Its `upsd` listens on 127.0.0.1:3493 on the Pi and
 * answers a tiny line-based text protocol without a login for reading, so
 * this speaks it directly: no child process, no `upsc`, no PATH.
 *
 *   -> LIST VAR ups
 *   <- BEGIN LIST VAR ups
 *   <- VAR ups battery.charge "100"
 *   <- ...
 *   <- END LIST VAR ups          (or one line: ERR <CODE>)
 *   -> LOGOUT
 *
 * ONLY FOUR READINGS ARE READ AT ALL ON THIS UNIT: ups.status, battery.charge,
 * battery.voltage and battery.runtime.
 *
 * CORRECTED 2026-12-01, AND THE CORRECTION MATTERS: battery.charge and
 * battery.runtime ARE NOT TRUSTWORTHY WHILE DISCHARGING, which is the only time
 * anything is asked of them. Measured on a real mains cut: an hour in, the charge
 * read 95 and the runtime 3420 s; twenty seconds after the mains returned the
 * same two readings said 40 and 1440, then climbed 40 -> 49 -> 52 -> 55 -> 58 and
 * stopped. A battery cannot gain 18 points in four minutes, so the 95 was the
 * false number and the truth was about 58%: the charge runs roughly 35 points
 * OPTIMISTIC under load. battery.voltage never contradicted itself over the same
 * hour (27.4 floating, 25.4 as the load transferred, 25.0 after an hour, 26.2
 * recovering on charge), so it is the honest one, and
 * scripts/pi/ups-shutdown.mjs shuts the Pi down on VOLTAGE and never on charge
 * (docs/decisions/2026-12-01-ups-shutdown-on-voltage.md).
 *
 * The tile's own thresholds below still read the charge, left unchanged on
 * purpose: what the TILE calls amber is a separate decision with its own release
 * note, and these numbers are loose enough that even an optimistic reading turns
 * it. Anyone tightening them should move to the voltage rather than trust these.
 *
 * Syndome rebadges a CyberPower chipset
 * and NUT reads it through CyberPower's map, so output.voltage says 4.2 (the
 * front panel says ~239) and the maker and serial read "1" and zeros. The
 * rest are not read, on purpose. ups.load reads 0 because, on 2026-11-29,
 * only a ~7 W access point was on the battery: nothing here depends on it.
 */

/** NUT's own name for the unit on the Pi (`upsc -l` answered `ups`, 2026-11-29). */
export const NUT_UPS_NAME = "ups";
export const NUT_HOST = "127.0.0.1";
export const NUT_PORT = 3493;
/** A UPS or NUT that has gone away must make the tile amber quickly, never hang the page. */
export const NUT_TIMEOUT_MS = 2_000;

/** Below this charge on mains the battery is not holding a charge: amber. */
export const CHARGE_WARN_BELOW = 50;
/** At or below this the next cut is minutes, not hours: red. */
export const CHARGE_FAIL_AT_OR_BELOW = 20;

export type UpsFacts = {
  /** Raw ups.status, e.g. "OL" or "OB DISCHRG"; null when not read. */
  status: string | null;
  /** Percent, 0–100. */
  charge: number | null;
  /** Volts across the two 12 V batteries in series (about 27 when full). */
  voltage: number | null;
  /**
   * Seconds, and THE UNIT'S OWN ESTIMATE from the load it believes it has,
   * never a measured runtime. While almost nothing is plugged in it is
   * arithmetic on a near-zero load.
   */
  runtimeEstimateSeconds: number | null;
  /** Why it could not be read, in plain English; null when it was. */
  unreadable: "notOnPi" | "noAnswer" | "noUps" | "driverDown" | "staleData" | "garbled" | null;
};

export type UpsJudgement = { state: "ok" | "warn" | "fail" | "off"; error?: string; facts: UpsFacts };

const EMPTY: Omit<UpsFacts, "unreadable"> = { status: null, charge: null, voltage: null, runtimeEstimateSeconds: null };

/** The VAR lines of a LIST VAR answer, as key → value. Throws an Error carrying NUT's code on ERR. */
export function parseNutList(text: string, ups = NUT_UPS_NAME): Map<string, string> {
  const vars = new Map<string, string>();
  let begun = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const err = /^ERR\s+(\S+)/.exec(line);
    if (err && !begun) throw new NutError(err[1]);
    if (line === `BEGIN LIST VAR ${ups}`) begun = true;
    else if (line === `END LIST VAR ${ups}`) return vars;
    else if (begun) {
      const m = /^VAR\s+(\S+)\s+(\S+)\s+"((?:[^"\\]|\\.)*)"$/.exec(line);
      if (m && m[1] === ups) vars.set(m[2], m[3].replace(/\\(.)/g, "$1"));
    }
  }
  throw new NutError(begun ? "TRUNCATED" : "NO-LIST");
}

export class NutError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(`NUT answered ${code}`);
    this.code = code;
  }
}

const num = (v: string | undefined): number | null => {
  if (v === undefined) return null;
  const n = Number(v.trim());
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
};

/**
 * Green, amber or red from the four trusted readings. ups.status is a list of
 * flags (OL on mains, OB on battery, LB low battery, RB replace battery,
 * CHRG charging, …). LB is the unit's own low-battery signal, the one NUT
 * shuts the Pi down on, so it is red whatever the charge says.
 */
export function judgeUps(vars: Map<string, string>): UpsJudgement {
  const status = vars.get("ups.status")?.trim() || null;
  const facts: UpsFacts = {
    status,
    charge: num(vars.get("battery.charge")),
    voltage: num(vars.get("battery.voltage")),
    runtimeEstimateSeconds: num(vars.get("battery.runtime")),
    unreadable: null,
  };
  const flags = new Set((status ?? "").split(/\s+/).filter(Boolean));
  const charge = facts.charge;

  if (flags.has("RB")) return { state: "fail", error: "The UPS reports its battery needs replacing.", facts };
  if (flags.has("LB")) return { state: "fail", error: "The UPS reports a low battery; the Pi shuts itself down at this point.", facts };
  if (charge !== null && charge <= CHARGE_FAIL_AT_OR_BELOW) {
    return { state: "fail", error: `The battery is at ${charge}%.`, facts };
  }
  if (flags.has("OB")) return { state: "warn", error: "The mains is off: the Pi is running on the UPS battery.", facts };
  if (!status || !flags.has("OL")) {
    return { state: "warn", error: status ? `The UPS reports "${status}", which is not "on mains".` : "The UPS did not report its status.", facts };
  }
  if (charge === null) return { state: "warn", error: "The UPS did not report its battery charge.", facts };
  if (charge < CHARGE_WARN_BELOW) {
    return { state: "warn", error: `The battery is at ${charge}% on mains${flags.has("CHRG") ? " (charging)" : ""}.`, facts };
  }
  return { state: "ok", facts };
}

/** What a failure to read means for the tile. Amber, never red: the battery may be fine, we just cannot see it. */
export function unreadableJudgement(err: unknown): UpsJudgement {
  const code = err instanceof NutError ? err.code : null;
  const errno = (err as { code?: unknown } | null)?.code;
  if (code === "UNKNOWN-UPS") {
    return { state: "warn", error: `NUT is running but has no UPS called "${NUT_UPS_NAME}".`, facts: { ...EMPTY, unreadable: "noUps" } };
  }
  if (code === "DRIVER-NOT-CONNECTED") {
    return { state: "warn", error: "NUT cannot reach the UPS: is its USB lead plugged into the Pi?", facts: { ...EMPTY, unreadable: "driverDown" } };
  }
  if (code === "DATA-STALE") {
    return { state: "warn", error: "NUT's last reading from the UPS is stale: the USB link may have dropped.", facts: { ...EMPTY, unreadable: "staleData" } };
  }
  if (code) return { state: "warn", error: `NUT answered ${code}.`, facts: { ...EMPTY, unreadable: "garbled" } };
  const why = errno === "ECONNREFUSED" ? "nothing is listening" : err instanceof Error ? err.message : String(err);
  return {
    state: "warn",
    error: `No answer from NUT at ${NUT_HOST}:${NUT_PORT} (${why}); the UPS cannot be read and the Pi would not be shut down cleanly.`,
    facts: { ...EMPTY, unreadable: "noAnswer" },
  };
}

/** The tile on a machine that is not the Pi: there is no UPS here to read. */
export function notOnPi(): UpsJudgement {
  return { state: "off", facts: { ...EMPTY, unreadable: "notOnPi" } };
}

/**
 * One LIST VAR round trip. node:net is imported only when called, so the
 * Worker bundle never opens a socket; only the Pi calls this.
 */
export async function readNutVars(
  { host = NUT_HOST, port = NUT_PORT, ups = NUT_UPS_NAME, timeoutMs = NUT_TIMEOUT_MS } = {},
): Promise<Map<string, string>> {
  const net = await import("node:net");
  return new Promise((resolve, reject) => {
    let buf = "";
    let done = false;
    const socket = net.createConnection({ host, port });
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.destroy();
      fn();
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error(`no reply within ${timeoutMs / 1000} seconds`))),
      timeoutMs,
    );
    socket.setEncoding("utf8");
    socket.on("connect", () => socket.write(`LIST VAR ${ups}\nLOGOUT\n`));
    socket.on("data", (chunk: string) => {
      buf += chunk;
      // Done at the list's end or at an ERR, without waiting for LOGOUT's goodbye.
      if (buf.includes(`END LIST VAR ${ups}`) || /^ERR\s/m.test(buf)) {
        finish(() => {
          try {
            resolve(parseNutList(buf, ups));
          } catch (e) {
            reject(e);
          }
        });
      }
    });
    socket.on("error", (e) => finish(() => reject(e)));
    socket.on("close", () =>
      finish(() => {
        try {
          resolve(parseNutList(buf, ups));
        } catch (e) {
          reject(e);
        }
      }),
    );
  });
}

const UPS_STATES = new Set(["ok", "warn", "fail", "off"]);

/**
 * The Worker asks the Pi's own GET /api/status/health (#mzu7v), the feed Home
 * Assistant reads: the same STATUS_READ_TOKEN, sent straight to the tunnel
 * with the origin key, as checkOrigin() does. NO NEW PI ROUTE: the Pi cannot
 * tell the Worker from a visitor (the Worker forwards every request with the
 * origin key), so the only thing guarding this is the feed's own token.
 * The feed carries states and numbers, never error text, so the reason in
 * the mail is rebuilt from the numbers (docs/decisions/2026-11-29-ups-alert-mail.md).
 */
export async function askPiAboutUps(host: string, originKey: string, token: string, fetchImpl: typeof fetch = fetch): Promise<UpsJudgement> {
  const empty = EMPTY;
  const unreachable = (why: string): UpsJudgement => ({
    state: "warn",
    error: `Could not ask the Pi about the UPS: ${why}`,
    facts: { ...empty, unreadable: "noAnswer" },
  });
  try {
    const res = await fetchImpl(`https://${host}/api/status/health`, {
      cache: "no-store",
      headers: { "x-origin-key": originKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3_500),
    });
    if (!res.ok) return unreachable(`the Pi's health feed answered ${res.status}.`);
    const body = (await res.json()) as {
      checks?: { ups?: { state?: unknown } };
      numbers?: { upsBatteryChargePercent?: unknown; upsOnBattery?: unknown; upsRuntimeEstimateMinutes?: unknown };
    };
    const state = body.checks?.ups?.state;
    if (typeof state !== "string" || !UPS_STATES.has(state)) return unreachable("its feed had no UPS state.");
    const n = body.numbers ?? {};
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const charge = num(n.upsBatteryChargePercent);
    const minutes = num(n.upsRuntimeEstimateMinutes);
    const facts: UpsFacts = {
      ...empty,
      status: n.upsOnBattery === true ? "OB" : n.upsOnBattery === false ? "OL" : null,
      charge,
      runtimeEstimateSeconds: minutes === null ? null : minutes * 60,
      unreadable: null,
    };
    if (state === "ok" || state === "off") return { state, facts };
    const parts = [
      n.upsOnBattery === true ? "on battery (mains off)" : n.upsOnBattery === false ? "on mains" : null,
      charge === null ? null : `charge ${charge}%`,
      minutes === null ? null : `the unit estimates ${minutes} min left`,
    ].filter(Boolean);
    return {
      state: state as "warn" | "fail",
      error: `The Pi reports the UPS as ${state === "fail" ? "failing" : "needing attention"}${parts.length ? `: ${parts.join(", ")}` : ""}. Settings → System status, drawn by the Pi, has the detail.`,
      facts,
    };
  } catch (err) {
    return unreachable(err instanceof Error ? err.message : String(err));
  }
}
