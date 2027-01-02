import { after } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { claimMonthlyRun, runMonthlyFullCheck } from "@/lib/storage/monthly";
import { subrequestsLeft } from "@/lib/subrequest-budget";

/**
 * POST /api/storage/monthly: starts the monthly full storage count and link check (#stkjb t7, src/lib/storage/monthly.ts)
 * and answers 202 at once; the work runs after the answer. The Worker's cron sends it to the Pi once a night until a run
 * this month has finished (worker/monthly-check.mjs). Refused where subrequests are metered (inside the Worker), because
 * there the full check would be cut short. Bearer-authenticated with the service-role key, as the nightly routes are.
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
  const headers = { "cache-control": "no-store" };
  if (!authorised(request)) return Response.json({ error: "Not authorised." }, { status: 401, headers });
  if (subrequestsLeft() !== Infinity) return Response.json({ error: "Runs on the Pi only." }, { status: 503, headers });
  if (!claimMonthlyRun()) return Response.json({ running: true }, { status: 409, headers });
  after(() => runMonthlyFullCheck().catch((err) => console.error(`monthly-full-check: ${(err as Error)?.message ?? err}`)));
  return Response.json({ started: true }, { status: 202, headers });
}
