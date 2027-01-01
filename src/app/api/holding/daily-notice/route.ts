import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { createHash, timingSafeEqual } from "node:crypto";
import { jobLinkOrigin } from "@/lib/site-hosts";
import { runHoldingDailyNotice } from "@/lib/holding/daily-notice";

/**
 * POST /api/holding/daily-notice: the daily mail to Admins while Drive is disconnected (src/lib/holding/daily-notice.ts).
 * The Worker's cron calls it in-process once a day (worker/index.mjs, `scheduled`), exactly as /api/calendar/sweep is
 * called. Bearer-authenticated with the service-role key; the proxy lets this one path through signed out and this
 * check is what guards it.
 */
export const dynamic = "force-dynamic";

const digest = (s: string) => createHash("sha256").update(s).digest();

function authorised(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !key) return false;
  return timingSafeEqual(digest(token), digest(key));
}

/** The shelters this tick is due for (worker/morning.mjs). No body, or one that does not say, means everything, as before. */
async function dueFrom(request: Request): Promise<{ shelters: Set<string>; unowned: boolean } | null> {
  try {
    const j = (await request.json()) as { shelters?: unknown; unowned?: unknown };
    if (!Array.isArray(j.shelters)) return null;
    return { shelters: new Set(j.shelters.filter((s): s is string => typeof s === "string")), unowned: j.unowned === true };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!authorised(request)) {
    return Response.json({ error: "Not authorised." }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  try {
    const results = await runHoldingDailyNotice(jobLinkOrigin(request.url) ?? new URL(request.url).origin, await dueFrom(request));
    const bad = results.some((r) => r.mailed === 0 && r.note !== "nothing waiting");
    return Response.json({ results }, { status: bad ? 207 : 200, headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`holding-daily-notice: ${(err as Error)?.message ?? err}`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
