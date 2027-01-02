// The monthly full storage count and link check (#stkjb t7), started on the Pi by one request from the Worker's cron.
//
// The Worker's free plan allows 50 subrequests a run, so inside the Worker the recount does one shelter a night and the
// link check reads only Drive's change list (t6). Once a month both run in full on the Pi, where nothing meters them
// (src/lib/storage/monthly.ts, POST /api/storage/monthly). The Worker asks once a night, at 02:00 Bangkok, whether a run
// has finished since the first of this month (scheduled_writer_runs.last_ok_at for MONTHLY_JOB); if not, it sends the
// request. So the first night after deploy runs it, a Pi that is down is asked again the next night, and a run that
// died part way is started again. docs/decisions/2027-01-02-monthly-full-check-on-the-pi.md
//
// Plain JavaScript, no imports: the route imports monthlySummary, and the Worker the rest.

export const MONTHLY_JOB = "monthly-full-check";
export const MONTHLY_PATH = "/api/storage/monthly";

/** The one tick a night that may send the request: 19:00-19:14 UTC, 02:00 in Thailand, when the shelter is quiet. */
export function isMonthlyTick(at) {
  const d = new Date(at);
  return d.getUTCHours() === 19 && d.getUTCMinutes() < 15;
}

/** Due when no run has finished since the start of this month (UTC). */
export function monthlyDue(lastOkAt, at) {
  if (!lastOkAt) return true;
  const d = new Date(at);
  return Date.parse(lastOkAt) < Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

/** What the Pi's run comes to, as a writer-run outcome and a note a person can read. */
export function monthlySummary(recounts, links, linkError, maxCalls) {
  const failedCounts = recounts.filter((r) => r.error);
  const counted = recounts.filter((r) => r.result && r.result.checked);
  const finished = links.filter((r) => r.checked && "asked" in r);
  const refused = links.filter((r) => r.refused);
  const stillPartial = links.length >= maxCalls;
  const parts = [
    `storage counted for ${counted.length} of ${recounts.length} shelter(s)`,
    ...failedCounts.map((r) => `count failed for ${r.shelter}: ${r.error}`),
    `full link check finished for ${finished.length} shelter(s), asked ${finished.reduce((n, r) => n + r.asked, 0)}, dead ${finished.reduce((n, r) => n + r.dead, 0)}, in ${links.length} call(s)`,
    ...(refused.length ? [`could not use the Google account of ${refused.map((r) => r.refused).join(", ")}`] : []),
    ...(linkError ? [`link check failed: ${linkError}`] : []),
    ...(stillPartial ? [`link check still not done after ${maxCalls} calls`] : []),
  ];
  return { outcome: failedCounts.length || linkError || stillPartial ? "failed" : "ok", note: parts.join("; ") };
}

/**
 * The Worker's stage: on the monthly tick, when due, one POST to the Pi. Returns the heartbeat line. Never throws.
 * Spends two subrequests (the read and the request).
 */
export async function runMonthlyTrigger(env, at, fetchImpl = fetch) {
  if (!isMonthlyTick(at)) return "monthly-full-check: not due";
  const missing = ["ORIGIN_HOST", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter((k) => !env[k]);
  if (missing.length) return `monthly-full-check: skipped, not set: ${missing.join(", ")}`;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const read = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/scheduled_writer_runs?job=eq.${MONTHLY_JOB}&select=last_ok_at`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!read.ok) return `monthly-full-check: failed, cannot read the last run (${read.status})`;
    const rows = await read.json();
    if (!monthlyDue(rows[0]?.last_ok_at ?? null, at)) return "monthly-full-check: not due, done this month";
    const publicHost = env.STATUS_ALERT_SITE ? new URL(env.STATUS_ALERT_SITE).host : env.ORIGIN_HOST;
    const res = await fetchImpl(`https://${env.ORIGIN_HOST}${MONTHLY_PATH}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "x-origin-key": env.ORIGIN_KEY ?? "",
        "x-lanna-public-host": publicHost,
        "x-forwarded-host": publicHost,
        "x-forwarded-proto": "https",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
    const text = (await res.text()).slice(0, 200);
    if (res.status === 202) return "monthly-full-check: 202, started on the Pi";
    if (res.status === 409) return "monthly-full-check: 200, already running on the Pi";
    return `monthly-full-check: failed, the Pi answered ${res.status} ${text}; tries again tomorrow night`;
  } catch (err) {
    return `monthly-full-check: failed, the Pi did not answer (${err?.message ?? err}); tries again tomorrow night`;
  }
}
