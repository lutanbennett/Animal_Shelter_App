import { createHash, timingSafeEqual } from "node:crypto";
import { jobLinkOrigin } from "@/lib/site-hosts";
import { pollCalendarChanges } from "@/lib/clinics/calendar-poll";
import { ROW_MAX_SUBREQUESTS, syncPendingVisits } from "@/lib/clinics/calendar-sync";
import { withShelterCalendarsPreloaded } from "@/lib/google/shelter-calendar-credentials";
import { subrequestsLeft } from "@/lib/subrequest-budget";

/**
 * POST /api/calendar/sweep: the safety net for the shelter calendar. The Worker's cron calls it
 * in-process every 15 minutes (worker/index.mjs, `scheduled`) and it sends every visit that is out of
 * date or never sent (src/lib/clinics/calendar-sync.ts), so a Google outage heals by itself.
 * Bearer-authenticated with the service-role key, exactly as /api/status/alerts is; the proxy lets this
 * one path through signed out and this check is what guards it.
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

export async function POST(request: Request) {
  if (!authorised(request)) {
    return Response.json({ error: "Not authorised." }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const origin = jobLinkOrigin(request.url);
  // From the Worker's cron this shares one invocation's subrequest budget with every other stage (#7dicq). If what is left
  // cannot cover the reads every sweep makes plus one visit, stand aside rather than eat the reserve the heartbeat's own
  // write needs. Outside the cron subrequestsLeft() is Infinity, so a manual sweep always runs.
  if (subrequestsLeft() < SWEEP_FIXED_SUBREQUESTS + ROW_MAX_SUBREQUESTS) {
    return Response.json({ standAside: true, left: subrequestsLeft() }, { headers: { "cache-control": "no-store" } });
  }
  const budget = { canAfford: (n: number) => subrequestsLeft() >= n };
  const result = await withShelterCalendarsPreloaded(async () => {
    // Poll first: a move or delete in the calendar is applied before the sweep rebuilds events from the app.
    const polled = await pollCalendarChanges(origin);
    return { ...(await syncPendingVisits(origin, undefined, budget)), polled };
  });
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}

/**
 * What every sweep reads before it touches a visit: the preload (2), the open shelters (1, in the poll), the two pending
 * lists and the closed shelters (3), and marking refused visits (1). A property of this route's code, not of the data.
 */
const SWEEP_FIXED_SUBREQUESTS = 7;
