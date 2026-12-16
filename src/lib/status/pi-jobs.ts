/**
 * The Pi's own two jobs, as System status tiles (backlog #pimir, the noticing
 * half; docs/decisions/2026-11-29-pi-jobs-status.md).
 *
 * - The Drive mirror (`drive-mirror.timer`, daily 04:00 Bangkok) pulls the
 *   shelter's Drive onto the encrypted USB partition and writes
 *   <dest>/_mirror/status.json.
 * - The spare boot clone (`spare-clone.timer`, Sundays 05:00 Bangkok) copies
 *   the NVMe onto the same USB disk and writes its STATE_DIR/status.json.
 *
 * Both files have the shape {lastAttempt, lastSuccess, result, detail}.
 *
 * AGE IS THE SIGNAL, NOT THE LAST RESULT. From 2026-11-12 the mirror failed
 * every night for eighteen nights and nothing said so. A unit that cannot
 * start, or a disk that is not mounted, writes nothing new at all, so a file
 * that is missing or has stopped moving is judged exactly as loud as one that
 * says "failed". `result` only adds to that; it never makes a stale file green.
 *
 * Only a page drawn by the Pi can read these files. On the Worker and a laptop
 * the tiles are grey, and the alert mail (which runs on the Worker) cannot see
 * them at all: #upsml, and the decision file says which routes do carry them.
 */

const HOUR = 3_600_000;

/** Where drive-mirror.mjs writes, by the same variable and default the script uses. */
export const MIRROR_DEST_DEFAULT = "/mnt/lanna-mirror";
/** Where spare-clone.sh writes (its STATE_DIR). */
export const SPARE_CLONE_STATUS_DEFAULT = "/var/lib/lanna-spare/status.json";

/**
 * How old the last success may be. Each pair is "one run missed, plus slack for
 * the timer's 5-minute jitter and the run's own length" (amber) and "two runs
 * missed in a row" (red). The decision file says why these numbers.
 */
export const MIRROR_WARN_AFTER_HOURS = 30;
export const MIRROR_FAIL_AFTER_HOURS = 50;
/** The nightly database backup (cron 03:00 Bangkok, about a minute): the same "one night missed / two" pair as the mirror. */
export const BACKUP_WARN_AFTER_HOURS = 30;
export const BACKUP_FAIL_AFTER_HOURS = 50;
/** Where scripts/backup.mjs writes on the Pi: beside its --local-copy folder (scripts/lib/backup-status.mjs). */
export const BACKUP_STATUS_NAME = "backups/status.json";
export const CLONE_WARN_AFTER_HOURS = 8 * 24;
export const CLONE_FAIL_AFTER_HOURS = 15 * 24;

/**
 * THE MIRROR ONLY (#pigrw): how full its disk is, judged beside the age. Against the RATE first (days of room left at
 * the growth actually measured), because video, more shelters and re-encoding change the rate and a fixed size would
 * not notice; a percentage is the backstop when there is no history yet, or the disk fills from something else.
 */
export const DISK_WARN_DAYS_LEFT = 180;
export const DISK_FAIL_DAYS_LEFT = 30;
export const DISK_WARN_PERCENT = 80;
export const DISK_FAIL_PERCENT = 95;
/** A rate measured over less than this is noise (one night's bulk upload), so none is claimed. */
export const DISK_MIN_RATE_DAYS = 7;

export type MirrorDisk = {
  state: "ok" | "warn" | "fail";
  /** Null when only the Pi's feed was asked. */
  mirrorBytes: number | null;
  freeBytes: number | null;
  percentUsed: number;
  /** Days until the disk is full at the measured growth; null with under a week of history, or no growth. */
  daysLeft: number | null;
};

export function diskState(percentUsed: number, daysLeft: number | null): MirrorDisk["state"] {
  if (percentUsed >= DISK_FAIL_PERCENT || (daysLeft !== null && daysLeft < DISK_FAIL_DAYS_LEFT)) return "fail";
  if (percentUsed >= DISK_WARN_PERCENT || (daysLeft !== null && daysLeft < DISK_WARN_DAYS_LEFT)) return "warn";
  return "ok";
}

/** status.json's `disk`; null when absent (a Pi still on the old script) or unusable. */
export function parseDisk(v: unknown): MirrorDisk | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  const num = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null);
  const used = num(d.usedBytes);
  const free = num(d.freeBytes);
  if (used === null || free === null || used + free === 0) return null;
  const percentUsed = Math.round((used / (used + free)) * 1000) / 10;
  const samples = (Array.isArray(d.samples) ? d.samples : [])
    .map((s) => ({ t: Date.parse((s as { at?: string })?.at ?? ""), bytes: num((s as { bytes?: unknown })?.bytes) }))
    .filter((s): s is { t: number; bytes: number } => Number.isFinite(s.t) && s.bytes !== null)
    .sort((a, b) => a.t - b.t);
  let daysLeft: number | null = null;
  if (samples.length > 1) {
    const [first, last] = [samples[0], samples[samples.length - 1]];
    const spanDays = (last.t - first.t) / (24 * HOUR);
    const perDay = (last.bytes - first.bytes) / spanDays;
    if (spanDays >= DISK_MIN_RATE_DAYS && perDay > 0) daysLeft = Math.floor(free / perDay);
  }
  return { state: diskState(percentUsed, daysLeft), mirrorBytes: num(d.mirrorBytes), freeBytes: free, percentUsed, daysLeft };
}

const diskWords = (d: MirrorDisk) =>
  `The mirror's disk is ${d.state === "fail" ? "FULL or nearly so" : "filling up"}: ${d.percentUsed}% used${d.daysLeft === null ? "" : `, about ${d.daysLeft} days of room left at the current rate`}.`;

/** The worse of the age judgement and the disk's, with both reasons. */
function withDisk(j: PiJobJudgement): PiJobJudgement {
  const d = j.facts.disk;
  if (!d || d.state === "ok") return j;
  const state = j.state === "fail" || d.state === "fail" ? "fail" : "warn";
  return { ...j, state, error: [diskWords(d), j.error].filter(Boolean).join(" ") };
}

export type PiJobSpec = {
  /** What the words call it. */
  name: string;
  warnAfterHours: number;
  failAfterHours: number;
  /**
   * Is a last run that said "failed" red at once? The clone writes over the
   * spare disk in place, so a failed clone may have left it unbootable: red. The
   * mirror is pull-only and keeps every file it already had, so one bad night
   * is amber, and age turns it red if it keeps happening.
   */
  failedRunIsRed: boolean;
};

export const MIRROR_SPEC: PiJobSpec = {
  name: "Drive mirror",
  warnAfterHours: MIRROR_WARN_AFTER_HOURS,
  failAfterHours: MIRROR_FAIL_AFTER_HOURS,
  failedRunIsRed: false,
};

export const CLONE_SPEC: PiJobSpec = {
  name: "spare boot clone",
  warnAfterHours: CLONE_WARN_AFTER_HOURS,
  failAfterHours: CLONE_FAIL_AFTER_HOURS,
  failedRunIsRed: true,
};

/**
 * The nightly backup (#bkloc). One failed night is amber, as the mirror: the dumps already in Drive are untouched,
 * and age turns it red if it keeps happening.
 */
export const BACKUP_SPEC: PiJobSpec = {
  name: "daily backup",
  warnAfterHours: BACKUP_WARN_AFTER_HOURS,
  failAfterHours: BACKUP_FAIL_AFTER_HOURS,
  failedRunIsRed: false,
};

export type PiJobFacts = {
  /** Why the file could not be judged; null when it was read. */
  unreadable: "notOnPi" | "missing" | "noPermission" | "garbled" | "noAnswer" | null;
  lastAttempt: string | null;
  lastSuccess: string | null;
  /** The job's own word: "ok", "failed", or (the clone) "absent". */
  result: string | null;
  /** Hours since lastSuccess, one decimal; null when there has never been one. */
  ageHours: number | null;
  /** The mirror's counts from its last run; null for the clone. */
  counts: Record<string, number> | null;
  /**
   * THE MIRROR ONLY: the shelter folders found under <dest>, one per shelter it
   * copies (`_mirror`, `_platform` and `lost+found` are not shelters). Since #mrmlt
   * the mirror walks every connected shelter; one it could not copy is named in
   * status.json's `detail` and fails the run, so the judgement already covers it,
   * and this list is only what is on disk. Null for the clone, or when <dest> could not be listed.
   */
  shelterFolders: string[] | null;
  /**
   * THE MIRROR ONLY: each shelter's own half (#stspl), keyed by shelters.key, from status.json's `shelters` (#mrmlt).
   * This is what a shelter's System status and its admins' mail are told; the top-level state is the platform's.
   * Null for the clone, or a status file from before #mrmlt.
   */
  shelters: Record<string, MirrorShelter> | null;
  /** THE BACKUP ONLY: the newest dump the job confirmed in Drive, when, and how many it keeps. Null otherwise. */
  backup: BackupReport | null;
  /** THE MIRROR ONLY: how full its disk is (#pigrw). Null or absent for the other jobs, and for an older status file. */
  disk?: MirrorDisk | null;
};

export type BackupReport = { env: string | null; newest: string | null; newestAt: string | null; count: number | null };

export type MirrorShelter = { state: "ok" | "warn" | "fail" | "off"; result: string | null; lastSuccess: string | null; ageHours: number | null };

export type PiJobJudgement = { state: "ok" | "warn" | "fail" | "off"; error?: string; facts: PiJobFacts };

const EMPTY: Omit<PiJobFacts, "unreadable"> = {
  lastAttempt: null,
  lastSuccess: null,
  result: null,
  ageHours: null,
  counts: null,
  shelterFolders: null,
  shelters: null,
  backup: null,
};

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const when = (v: string | null): number | null => {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};
const days = (hours: number) => (hours >= 48 ? `${Math.floor(hours / 24)} days` : `${Math.round(hours)} hours`);

/**
 * Green, amber or red from the text of a status file. Pure: `now` and the
 * folder list are passed in, so the tests pin every edge without a Pi.
 */
export function judgePiJob(
  spec: PiJobSpec,
  text: string,
  now: Date,
  shelterFolders: string[] | null = null,
): PiJobJudgement {
  return withDisk(judgeAge(spec, text, now, shelterFolders));
}

function judgeAge(
  spec: PiJobSpec,
  text: string,
  now: Date,
  shelterFolders: string[] | null = null,
): PiJobJudgement {
  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    raw = parsed as Record<string, unknown>;
  } catch {
    return {
      state: "warn",
      error: `The ${spec.name}'s status file could not be read as JSON, so whether it is running is not known.`,
      facts: { ...EMPTY, shelterFolders, unreadable: "garbled" },
    };
  }

  const lastAttempt = str(raw.lastAttempt);
  const lastSuccess = str(raw.lastSuccess);
  const result = str(raw.result);
  const counts =
    raw.counts && typeof raw.counts === "object" && !Array.isArray(raw.counts)
      ? Object.fromEntries(Object.entries(raw.counts as Record<string, unknown>).filter(([, n]) => typeof n === "number")) as Record<string, number>
      : null;
  const successAt = when(lastSuccess);
  // A success "in the future" is a clock fault, not freshness: count it as now.
  const ageHours = successAt === null ? null : Math.max(0, Math.round(((now.getTime() - successAt) / HOUR) * 10) / 10);
  const facts: PiJobFacts = { unreadable: null, lastAttempt, lastSuccess, result, ageHours, counts, shelterFolders, shelters: parseShelters(spec, raw.shelters, now), backup: spec === BACKUP_SPEC ? { env: str(raw.env), newest: str(raw.newest), newestAt: str(raw.newestAt), count: typeof raw.count === "number" ? raw.count : null } : null };
  if (spec === MIRROR_SPEC) facts.disk = parseDisk(raw.disk);
  const detail = str(raw.detail);
  const lastWords = result && result !== "ok" ? ` Its last run said "${result}"${detail ? `: ${detail}` : ""}.` : "";

  // Age first: it is the one signal a job that has stopped altogether cannot fake.
  if (ageHours === null) {
    return { state: "fail", error: `The ${spec.name} has never completed a run.${lastWords}`, facts };
  }
  if (ageHours > spec.failAfterHours) {
    return { state: "fail", error: `The ${spec.name} last succeeded ${days(ageHours)} ago.${lastWords}`, facts };
  }
  if (result === "failed" && spec.failedRunIsRed) {
    return { state: "fail", error: `The ${spec.name}'s last run failed${detail ? `: ${detail}` : ""}.`, facts };
  }
  if (ageHours > spec.warnAfterHours) {
    return { state: "warn", error: `The ${spec.name} last succeeded ${days(ageHours)} ago.${lastWords}`, facts };
  }
  if (result && result !== "ok") {
    return { state: "warn", error: `The ${spec.name}'s last run said "${result}"${detail ? `: ${detail}` : ""}.`, facts };
  }
  if (!result) {
    return { state: "warn", error: `The ${spec.name}'s status file does not say how its last run went.`, facts };
  }
  return { state: "ok", facts };
}

/**
 * One shelter's half of the mirror (#stspl), judged by the same thresholds as the whole. A shelter that never
 * connected a Drive ("not-connected") is grey: nothing to copy is not a fault. Exported so the Worker judges it the
 * same way from the Pi's feed, which carries each shelter's result and age.
 */
export function judgeMirrorShelter(result: string | null, ageHours: number | null, spec: PiJobSpec = MIRROR_SPEC): MirrorShelter["state"] {
  if (result === "not-connected") return "off";
  if (ageHours === null || ageHours > spec.failAfterHours) return "fail";
  if (ageHours > spec.warnAfterHours || (result !== null && result !== "ok")) return "warn";
  return "ok";
}

function parseShelters(spec: PiJobSpec, v: unknown, now: Date): Record<string, MirrorShelter> | null {
  if (spec !== MIRROR_SPEC || !v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, MirrorShelter> = {};
  for (const [key, entry] of Object.entries(v as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const result = str(e.result);
    const lastSuccess = str(e.lastSuccess);
    const t = when(lastSuccess);
    const ageHours = t === null ? null : Math.max(0, Math.round(((now.getTime() - t) / HOUR) * 10) / 10);
    out[key] = { state: judgeMirrorShelter(result, ageHours, spec), result, lastSuccess, ageHours };
  }
  return out;
}

/**
 * A status file that could not be opened. Missing is RED, as loud as a failed
 * run: on 2026-11-12 the disk did not reopen after a reboot, the mount point was
 * an empty folder, and this is exactly what that looks like. A file this app's
 * user may not read is amber: the job may be fine, we cannot see it.
 */
export function unopenedJudgement(spec: PiJobSpec, err: unknown, where: string): PiJobJudgement {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === "EACCES" || code === "EPERM") {
    return {
      state: "warn",
      error: `This app's user may not read ${where}, so whether the ${spec.name} is running cannot be seen from here.`,
      facts: { ...EMPTY, unreadable: "noPermission" },
    };
  }
  if (spec === BACKUP_SPEC) {
    // No file is not "no backups": the job writes it from its first run after this change reached the Pi (#bkloc).
    return {
      state: "warn",
      error: `The daily backup has not reported yet: there is no status file at ${where}. It writes one every time it runs, from its first run with this release; until then this tile cannot say how recent the backups are.`,
      facts: { ...EMPTY, unreadable: "missing" },
    };
  }
  return {
    state: "fail",
    error:
      spec === MIRROR_SPEC
        ? `No status file at ${where}: the encrypted mirror disk may not be unlocked and mounted, or the mirror has never run.`
        : `No status file at ${where}: the spare boot clone has never run, or its status has been removed.`,
    facts: { ...EMPTY, unreadable: "missing" },
  };
}

/**
 * Off the Pi (the Worker's alert run), ask the Pi's own health feed (#pjmal), exactly as askPiAboutUps does. The feed
 * carries the state, the age in hours and, for the mirror, each shelter's half keyed by tag (health-feed.ts), never
 * error text, so the reason is rebuilt from the numbers. Shelters come back keyed by TAG; the caller, which knows the
 * shelter keys, re-keys them. A Pi that does not answer is amber, never green and never a silent grey.
 */
export async function askPiAboutJob(
  which: "driveMirror" | "spareClone",
  host: string,
  originKey: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PiJobJudgement> {
  const spec = which === "driveMirror" ? MIRROR_SPEC : CLONE_SPEC;
  const unreachable = (why: string): PiJobJudgement => ({
    state: "warn",
    error: `Could not ask the Pi about the ${spec.name}: ${why}`,
    facts: { ...EMPTY, unreadable: "noAnswer" },
  });
  try {
    const res = await fetchImpl(`https://${host}/api/status/health`, {
      cache: "no-store",
      headers: { "x-origin-key": originKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3_500),
    });
    if (!res.ok) return unreachable(`the Pi's health feed answered ${res.status}.`);
    const body = (await res.json()) as {
      checks?: Record<string, { state?: unknown; checkedAt?: unknown }>;
      numbers?: Record<string, unknown>;
      driveMirrorShelters?: Record<string, { state?: unknown; ageHours?: unknown; result?: unknown }>;
    };
    const state = body.checks?.[which]?.state;
    if (state !== "ok" && state !== "warn" && state !== "fail" && state !== "off") return unreachable(`its feed had no ${spec.name} state.`);
    const n = body.numbers?.[which === "driveMirror" ? "driveMirrorLastSuccessAgeHours" : "spareCloneLastSuccessAgeHours"];
    const ageHours = typeof n === "number" && Number.isFinite(n) ? n : null;
    const lastSuccess = ageHours === null ? null : new Date(Date.now() - ageHours * HOUR).toISOString();
    let shelters: Record<string, MirrorShelter> | null = null;
    if (which === "driveMirror" && body.driveMirrorShelters && typeof body.driveMirrorShelters === "object") {
      shelters = {};
      for (const [tag, s] of Object.entries(body.driveMirrorShelters)) {
        const st = s?.state;
        if (st !== "ok" && st !== "warn" && st !== "fail" && st !== "off") continue;
        const age = typeof s.ageHours === "number" && Number.isFinite(s.ageHours) ? s.ageHours : null;
        shelters[tag] = { state: st, ageHours: age, result: typeof s.result === "string" ? s.result : null, lastSuccess: age === null ? null : new Date(Date.now() - age * HOUR).toISOString() };
      }
    }
    const facts: PiJobFacts = { ...EMPTY, unreadable: null, lastSuccess, ageHours, result: null, shelters };
    // #pigrw: a Pi on the older release sends neither number, and nothing is claimed about its disk.
    const percent = body.numbers?.driveMirrorDiskPercentUsed;
    if (which === "driveMirror" && typeof percent === "number" && Number.isFinite(percent)) {
      const left = body.numbers?.driveMirrorDiskDaysLeft;
      const daysLeft = typeof left === "number" && Number.isFinite(left) ? left : null;
      facts.disk = { state: diskState(percent, daysLeft), mirrorBytes: null, freeBytes: null, percentUsed: percent, daysLeft };
    }
    if (state === "ok" || state === "off") return { state, facts };
    const full = facts.disk && facts.disk.state !== "ok" ? `${diskWords(facts.disk)} ` : "";
    return {
      state,
      error: `${full}The Pi reports the ${spec.name} as ${state === "fail" ? "failing" : "needing attention"}${ageHours === null ? ": it has never completed a run" : `: last succeeded ${days(ageHours)} ago`}. Settings → System status, drawn by the Pi, has the detail.`,
      facts,
    };
  } catch (err) {
    return unreachable(err instanceof Error ? err.message : String(err));
  }
}

/** The tile on a machine that is not the Pi: neither job runs here. */
export function notOnPi(): PiJobJudgement {
  return { state: "off", facts: { ...EMPTY, unreadable: "notOnPi" } };
}

/** Shelter folders under the mirror's destination: every directory not starting with "_", bar lost+found. */
export function shelterFoldersIn(names: { name: string; isDirectory: boolean }[]): string[] {
  return names
    .filter((d) => d.isDirectory && !d.name.startsWith("_") && d.name !== "lost+found")
    .map((d) => d.name)
    .sort();
}

/**
 * Read and judge one job. node:fs is imported only when called, so the Worker
 * bundle never touches a file; only the Pi calls this.
 */
export async function readPiJob(spec: PiJobSpec, statusPath: string, mirrorDest: string | null, now = new Date()): Promise<PiJobJudgement> {
  const fs = await import("node:fs/promises");
  let text: string;
  try {
    text = await fs.readFile(statusPath, "utf8");
  } catch (err) {
    return unopenedJudgement(spec, err, statusPath);
  }
  let folders: string[] | null = null;
  if (mirrorDest) {
    try {
      const entries = await fs.readdir(mirrorDest, { withFileTypes: true });
      folders = shelterFoldersIn(entries.map((e) => ({ name: e.name, isDirectory: e.isDirectory() })));
    } catch {
      folders = null;
    }
  }
  return judgePiJob(spec, text, now, folders);
}
