import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { createHash, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/health/snapshot (#dhlth t2): stores each shelter's total open reviews for today, once a day, from the Worker's cron on the
 * platform host (worker/index.mjs, runHealthSnapshot). Bearer-authenticated with the service-role key, as /api/holding/daily-notice is.
 * The database does the work (public.record_waiting_totals, 0588): one shelter failing never stops the others, and a failure is returned
 * per shelter. Counts only; nothing leaves the database but a shelter id, a total and an error text.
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
  try {
    const { data, error } = await createAdminClient().rpc("record_waiting_totals");
    if (error) throw new Error(error.message);
    const results = (data ?? []) as { out_shelter: string; out_total: number | null; out_error: string | null }[];
    const bad = results.some((r) => r.out_error);
    return Response.json({ results }, { status: bad ? 207 : 200, headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`health-snapshot: ${(err as Error)?.message ?? err}`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
