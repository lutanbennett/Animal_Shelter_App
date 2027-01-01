import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { createHash, timingSafeEqual } from "node:crypto";
import { runDriveLinkCheck } from "@/lib/drive-links/run";
import { subrequestsLeft } from "@/lib/subrequest-budget";

/**
 * POST /api/drive-links/check: the dead Drive link check (#dlnkc t2, src/lib/drive-links/run.ts). The Worker's cron calls
 * it in-process (worker/index.mjs, `scheduled`); each call checks at most one shelter that is due.
 * Bearer-authenticated with the service-role key; the proxy lets this one path through signed out and this check guards it.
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
  try {
    return Response.json(await runDriveLinkCheck(), { headers });
  } catch (err) {
    console.error(`drive-links: ${(err as Error)?.message ?? err} (${subrequestsLeft()} left)`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers });
  }
}
