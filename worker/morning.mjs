// Each shelter's own morning (#regst t8, docs/decisions/2026-12-22-time-zone-step-4.md).
//
// The once-a-day jobs used to run on the one 02:00 UTC tick, which is 09:00 in Thailand and only there. They now run on the
// 15-minute tick in which the clock in the SHELTER'S OWN zone (shelters.time_zone, 0589) reads 09:00 to 09:14, so a shelter in
// London gets its email at its own nine and not in the middle of its afternoon. Thailand's tick is unchanged: 02:00 UTC.
//
// The Worker asks which shelters are due and tells the route (`{ shelters: [id, ...] }`); a route called with no body does
// everything, as before. A failed read of the zones is NOT "nobody is due": it falls back to the old Thailand tick, so a hiccup
// can only make a job run as it always did, never silently not run.

export const MORNING_HOUR = 9;
export const FALLBACK_ZONE = "Asia/Bangkok";
const TTL_MS = 10 * 60_000;
let cached = null; // { rows: [{ id, time_zone }], until }

/** True when the clock in `zone` reads MORNING_HOUR:00 to :14 at `at` (ms). A zone this runtime does not know is never due. */
export function isMorningIn(zone, at) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(at);
    const num = (t) => Number(parts.find((p) => p.type === t)?.value);
    return num("hour") === MORNING_HOUR && num("minute") < 15;
  } catch {
    return false;
  }
}

/** Every shelter's zone, remembered for ten minutes in this isolate. Returns null when it cannot be read. */
async function shelterZones(env, fetchImpl, now) {
  if (cached && cached.until > now) return cached.rows;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/shelters?select=id,time_zone`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    cached = { rows, until: now + TTL_MS };
    return rows;
  } catch {
    return null;
  }
}

/**
 * Who is due at this tick: `{ shelters: [ids], unowned }`, `unowned` being the rows that name no shelter (they keep Thailand's
 * morning). `null` means "could not tell": the caller then uses the old fixed tick.
 */
export async function dueAtThisTick(env, scheduledMs, fetchImpl = fetch) {
  const rows = await shelterZones(env, fetchImpl, scheduledMs);
  if (!rows) return null;
  return {
    shelters: rows.filter((r) => r && typeof r.id === "string" && isMorningIn(r.time_zone || FALLBACK_ZONE, scheduledMs)).map((r) => r.id),
    unowned: isMorningIn(FALLBACK_ZONE, scheduledMs),
  };
}

/** The small hours in `zone`, 01:00 to 04:59: when the storage recount runs (#stpie). */
export function isNightIn(zone, at) {
  try {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", hour: "2-digit" }).format(at));
    return hour >= 1 && hour < 5;
  } catch {
    return false;
  }
}

/** The shelters where it is night at this tick, or null when the zones cannot be read. */
export async function nightAtThisTick(env, scheduledMs, fetchImpl = fetch) {
  const rows = await shelterZones(env, fetchImpl, scheduledMs);
  if (!rows) return null;
  return rows.filter((r) => r && typeof r.id === "string" && isNightIn(r.time_zone || FALLBACK_ZONE, scheduledMs)).map((r) => r.id);
}

/** The old rule, kept for a failed zone read: the 02:00-02:14 UTC tick. */
export const isThailandMorning = (scheduledMs) => isMorningIn(FALLBACK_ZONE, scheduledMs);

export function forgetZonesForTest() {
  cached = null;
}
