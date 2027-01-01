/**
 * GET /api/pi-status — the answer when no Worker is in front (`next dev`, or
 * the Pi asked directly): whatever is answering is the app, so it is up.
 * Deployed, the Worker answers this path itself and never passes it on
 * (worker/pi-status.mjs), so this never speaks for the Pi there. Without it
 * every signed-in dev page logged a "404 (Not Found)" on each poll.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ up: true }, { headers: { "cache-control": "no-store" } });
}
