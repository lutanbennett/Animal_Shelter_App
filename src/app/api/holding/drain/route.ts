import { jobFailureReason } from "@/lib/jobs/failure-reason";
import { sweepAuthorised } from "@/lib/holding/sweep-auth";
import { drainThisShelter } from "@/lib/holding/drain-sweep";

/** POST /api/holding/drain: drain the shelter named by x-shelter-id, if its Drive works (#emhld t14). Bearer-guarded; called by the Worker's tick. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sweepAuthorised(request)) return Response.json({ error: "Not authorised." }, { status: 401, headers: { "cache-control": "no-store" } });
  try {
    return Response.json(await drainThisShelter(), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`holding-drain: ${(err as Error)?.message ?? err}`);
    return Response.json({ error: jobFailureReason(err) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
