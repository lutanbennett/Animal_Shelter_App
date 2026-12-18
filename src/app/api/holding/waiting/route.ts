import { sweepAuthorised } from "@/lib/holding/sweep-auth";
import { shelterIdsWithWaiting } from "@/lib/holding/drain-sweep";

/** POST /api/holding/waiting: which shelters have held files waiting (#emhld t14). Bearer-guarded; the Worker then calls /api/holding/drain once per shelter. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sweepAuthorised(request)) return Response.json({ error: "Not authorised." }, { status: 401, headers: { "cache-control": "no-store" } });
  try {
    return Response.json({ shelters: await shelterIdsWithWaiting() }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(`holding-waiting: ${(err as Error)?.message ?? err}`);
    return Response.json({ error: "Run failed." }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
