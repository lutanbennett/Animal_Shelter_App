/**
 * The machine-readable half of System status: what GET /api/status/health
 * returns to Home Assistant (docs/home-assistant-monitoring.md).
 *
 * Deliberately a whitelist. It copies states, times and a handful of numbers
 * out of the health report and nothing else: never a check's `error` text
 * (which can name tables, hosts or settings), never a host name, a Drive id
 * or a file name. Pure and free of path aliases so scripts/check-status-health.mjs
 * can import it directly.
 */

export type FeedState = "ok" | "warn" | "fail" | "off";

type Result = { state: FeedState; checkedAt: string; durationMs: number; facts?: unknown };

/** Structural subset of HealthReport, so this file imports nothing from the app. */
export type FeedInput = {
  report: Record<string, Result>;
  /** Result of database_health() (0324); null when it could not be read. */
  databaseHealth: { sizeBytes: number; connections: number } | null;
  environment: string;
  now: Date;
  /** Which build answered (#mgdft t4): the git sha and the machine that drew it. */
  build?: { sha?: string | null; servedBy?: string | null };
};

/** Supabase's free tier. Size is judged against this. */
export const FREE_TIER_DB_MB = 500;
const SIZE_WARN = 0.8;
const SIZE_FAIL = 0.95;

const finite = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) ? n : null);
const round = (n: number | null, places = 1): number | null => (n === null ? null : Math.round(n * 10 ** places) / 10 ** places);

export function databaseSizeState(percent: number | null): FeedState {
  if (percent === null) return "fail";
  if (percent >= SIZE_FAIL * 100) return "fail";
  return percent >= SIZE_WARN * 100 ? "warn" : "ok";
}

export function buildHealthFeed({ report, databaseHealth, environment, now, build }: FeedInput) {
  const checks: Record<string, { state: FeedState; checkedAt: string; durationMs: number }> = {};
  for (const [key, r] of Object.entries(report)) {
    checks[key] = { state: r.state, checkedAt: r.checkedAt, durationMs: Math.round(r.durationMs) };
  }

  const facts = (key: string) => (report[key]?.facts ?? {}) as Record<string, unknown>;
  const sizeMb = databaseHealth ? databaseHealth.sizeBytes / 1_048_576 : null;
  const sizePercent = sizeMb === null ? null : (sizeMb / FREE_TIER_DB_MB) * 100;
  checks.databaseSize = { state: databaseSizeState(sizePercent), checkedAt: now.toISOString(), durationMs: 0 };

  const newest = facts("backup").newest as { ageDays?: unknown } | null | undefined;
  const origin = facts("origin");
  const release = facts("release");
  const ups = facts("ups");
  const mirror = facts("driveMirror");
  const clone = facts("spareClone");
  const creds = Array.isArray(facts("credentials").credentials) ? (facts("credentials").credentials as { daysLeft?: unknown }[]) : [];
  const credDays = creds.map((c) => finite(c.daysLeft)).filter((n): n is number => n !== null);

  return {
    generatedAt: now.toISOString(),
    environment,
    // #mgdft t4: two honest answers that disagree are told apart by the build and machine that gave each.
    build: { sha: typeof build?.sha === "string" && build.sha ? build.sha : null, servedBy: typeof build?.servedBy === "string" && build.servedBy ? build.servedBy : null },
    checks,
    numbers: {
      databaseResponseMs: finite(facts("database").latencyMs),
      databaseSizeMb: round(sizeMb),
      databaseSizeLimitMb: FREE_TIER_DB_MB,
      databaseSizePercent: round(sizePercent),
      databaseConnections: databaseHealth ? databaseHealth.connections : null,
      newestBackupAgeDays: round(finite(newest?.ageDays), 2),
      releaseVersion: typeof release.version === "string" ? release.version : null,
      originInUse: origin.drawnByPi === true || typeof origin.host === "string",
      // The UPS (src/lib/status/ups.ts): numbers only, null wherever it was not read
      // (every machine but the Pi). The runtime is the UNIT'S OWN ESTIMATE, not a measurement.
      upsBatteryChargePercent: finite(ups.charge),
      upsOnBattery: typeof ups.status === "string" ? ups.status.split(/\s+/).includes("OB") : null,
      upsRuntimeEstimateMinutes: finite(ups.runtimeEstimateSeconds) === null ? null : Math.round((ups.runtimeEstimateSeconds as number) / 60),
      // The Pi's own jobs (src/lib/status/pi-jobs.ts): hours since each last
      // succeeded, null off the Pi or when there was no file. AGE is the signal:
      // a stopped job writes nothing, so its last result can stay "ok" for ever.
      driveMirrorLastSuccessAgeHours: finite(mirror.ageHours),
      // How many shelter folders the mirror holds. Today it copies one shelter
      // (#mrmlt); this is the number to compare once a second shelter is connected.
      driveMirrorShelterFolders: Array.isArray(mirror.shelterFolders) ? mirror.shelterFolders.length : null,
      // #pigrw: how full the mirror's disk is, and the days of room left at the measured growth; null when unknown.
      driveMirrorDiskPercentUsed: finite((mirror.disk as { percentUsed?: unknown } | null | undefined)?.percentUsed),
      driveMirrorDiskDaysLeft: finite((mirror.disk as { daysLeft?: unknown } | null | undefined)?.daysLeft),
      spareCloneLastSuccessAgeHours: finite(clone.ageHours),
      // Days until the soonest-dated Cloudflare token the app holds lapses (src/lib/status/credentials.ts);
      // null when none carries a date. A number only: never a token's name or value.
      credentialSoonestExpiryDays: credDays.length ? Math.min(...credDays) : null,
    },
  };
}

/* ---- each shelter's half of the Drive mirror, without its name (#stspl) ---- */

export type FeedMirrorShelter = { state: FeedState; ageHours: number | null; result: string | null };

/**
 * A shelter's tag in the feed: the first 16 hex of SHA-256("<token>:<shelters.key>"). The feed never carries a
 * shelter's folder name (scripts/check-status-health.mjs asserts it), yet the Worker must know WHICH shelter's copy
 * failed, to mail that shelter's admins. It holds the same STATUS_READ_TOKEN and every shelter key, so it computes
 * the same tags and matches them; a reader with the token but not the keys learns only how many shelters there are.
 * Web Crypto, so the Worker and the Pi both run it.
 */
export async function shelterTag(token: string, shelterKey: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${token}:${shelterKey}`)));
  return Array.from(bytes.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The mirror's per-shelter facts, re-keyed by tag. */
export async function tagMirrorShelters(
  token: string,
  shelters: Record<string, { state: FeedState; ageHours: number | null; result: string | null }> | null | undefined,
): Promise<Record<string, FeedMirrorShelter>> {
  const out: Record<string, FeedMirrorShelter> = {};
  for (const [key, s] of Object.entries(shelters ?? {})) {
    out[await shelterTag(token, key)] = { state: s.state, ageHours: finite(s.ageHours), result: s.result === "not-connected" || s.result === "ok" || s.result === "failed" ? s.result : null };
  }
  return out;
}

/* ---- the guard: its own bearer token, and a limit --------------------- */

/** Constant-time comparison without node:crypto, so the Worker and the checks both run it. */
export function tokenMatches(header: string | null, expected: string | undefined): boolean {
  if (!expected || expected.length < 16) return false; // an unset or toy token opens nothing
  const given = header && header.startsWith("Bearer ") ? header.slice(7) : "";
  let diff = given.length ^ expected.length;
  const len = Math.max(given.length, expected.length);
  for (let i = 0; i < len; i++) diff |= (given.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  return diff === 0;
}

/** Fixed-window counter. Per server instance, which is plenty to blunt guessing and runaway polling. */
export function makeLimiter(max: number, windowMs: number, clock: () => number = Date.now) {
  let start = 0;
  let count = 0;
  return () => {
    const t = clock();
    if (t - start >= windowMs) {
      start = t;
      count = 0;
    }
    count += 1;
    return count <= max;
  };
}
