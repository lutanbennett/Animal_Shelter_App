import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { createHash, timingSafeEqual } from "node:crypto";
import { runStagedSweep } from "@/lib/uploads/staged-sweep";

/**
 * POST /api/uploads/staged-sweep: the daily housekeeping for staged uploads nothing points at (#stgor,
 * src/lib/uploads/staged-sweep.ts). The Worker's cron calls it in-process once a day (worker/index.mjs, `scheduled`).
 * REPORTS ONLY unless the request says ?remove=1, which the Worker sends only when STAGED_SWEEP_REMOVE is "on".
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
  if (!authorised(request)) {
    return Response.json({ error: "Not authorised." }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  try {
    const remove = new URL(request.url).searchParams.get("remove") === "1";
    const result = await runStagedSweep(remove);
    // A non-2xx turns the Scheduled jobs tile on System status red; the Worker puts `fault` into the tile's words.
    return Response.json(result, { status: result.fault ? 424 : 200, headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`staged-orphan-sweep: ${(err as Error)?.message ?? err}`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
