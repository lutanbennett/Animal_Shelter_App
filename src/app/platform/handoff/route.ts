import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { CHOOSER_PATH } from "@/lib/auth/chooser-path";
import { mintHandoff } from "@/lib/auth/handoff";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";

/**
 * Straight into a shelter from the chooser (#sgnwf step 4). Product host only. Mints a 30-second, single-use token for
 * the signed-in login at the named shelter and sends the browser to that shelter's own address with it in the URL
 * FRAGMENT (never sent to a server, a log or a Referer). Specification: docs/decisions/2026-12-03-front-door-handoff-schema.md.
 * Every refusal goes back to the chooser, never a 500.
 */
function send(url: string) {
  const res = NextResponse.redirect(url, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

export async function GET(request: NextRequest) {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) return new NextResponse("Not found.", { status: 404 });
  const base = request.nextUrl.origin;
  const back = (reason: string) => send(`${base}${CHOOSER_PATH}?handoff=${encodeURIComponent(reason)}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return send(`${base}/login?next=${encodeURIComponent(CHOOSER_PATH)}`);

  const shelter = request.nextUrl.searchParams.get("shelter") ?? "";
  // The signed-in login's own view, not the service role: it is the same list the chooser drew.
  const { data } = await supabase.rpc("my_shelters");
  const row = ((data ?? []) as { shelter_id: string; host: string | null; archived: boolean }[]).find((r) => r.shelter_id === shelter);
  if (!row) return back("not_yours");
  if (row.archived) return back("closed");
  if (!row.host) return back("no_address");

  const minted = await mintHandoff(user.id, row.shelter_id);
  if (!minted.ok) {
    console.warn(`[handoff] mint refused: ${minted.reason}`);
    return back("refused");
  }
  return send(`https://${row.host}/auth/handoff#t=${minted.token}`);
}
