import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { createHash, timingSafeEqual } from "node:crypto";
import { runStorageRecount } from "@/lib/storage/recount";
import { subrequestsLeft } from "@/lib/subrequest-budget";

/**
 * POST /api/storage/recount: the nightly storage recount (#stpie t1, src/lib/storage/recount.ts). The Worker's cron calls
 * it in-process at night (worker/index.mjs, `scheduled`); each call counts at most one shelter that is due.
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
    // The Worker names the shelters where it is night; a call with no body does any shelter that is due.
    const body = (await request.json().catch(() => null)) as { shelters?: unknown } | null;
    const ids = Array.isArray(body?.shelters) ? body.shelters.filter((s): s is string => typeof s === "string") : undefined;
    return Response.json(await runStorageRecount(ids), { headers });
  } catch (err) {
    console.error(`storage-recount: ${(err as Error)?.message ?? err} (${subrequestsLeft()} left)`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers });
  }
}
