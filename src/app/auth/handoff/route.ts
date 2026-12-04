import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { loadSessionRole, signedInLandingPath } from "@/lib/auth/app-access";
import { looksLikeHandoffToken, redeemHandoff, sessionTokenHashFor } from "@/lib/auth/handoff";
import { getPublicSiteState } from "@/lib/public-site-request";
import { requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";

/**
 * The shelter's end of the one-time handoff (#sgnwf step 4); the mint is src/app/platform/handoff/route.ts and the
 * specification docs/decisions/2026-12-03-front-door-handoff-schema.md.
 *
 * GET serves a tiny page that reads the token from the URL FRAGMENT, POSTs it here, and clears the fragment. It has to be
 * a POST: a mail scanner or prefetcher issues GETs and so can never spend a token. Every outcome that is not a success
 * answers the visitor the same way (a plain "please sign in"); the reason goes only to the log.
 */
const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const FAILED = "/login?error=handoff";

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Signing in…</title></head><body style="font-family:system-ui,sans-serif;padding:2rem"><p>Signing you in…</p><noscript><p><a href="${FAILED}">Please sign in.</a></p></noscript><script>
(function () {
  var m = /^#t=([A-Za-z0-9_-]+)$/.exec(location.hash);
  history.replaceState(null, "", location.pathname);
  if (!m) { location.replace("${FAILED}"); return; }
  fetch("/auth/handoff", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: m[1] }) })
    .then(function (r) { return r.json(); })
    .then(function (j) { location.replace(j && typeof j.to === "string" && j.to.charAt(0) === "/" ? j.to : "${FAILED}"); })
    .catch(function () { location.replace("${FAILED}"); });
})();
</script></body></html>`;

export async function GET() {
  return new NextResponse(PAGE, { headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(request: NextRequest) {
  const fail = (why: string, level: "log" | "warn" = "log") => {
    console[level](`[handoff] exchange not completed: ${why}`);
    return NextResponse.json({ to: FAILED }, { headers: NO_STORE });
  };

  let token: unknown;
  try {
    token = ((await request.json()) as { token?: unknown })?.token;
  } catch {
    return fail("bad_body");
  }
  if (!looksLikeHandoffToken(token)) return fail("bad_token");

  const host = requestHost((n) => request.headers.get(n)) ?? (await headers()).get("host") ?? "";
  const redeemed = await redeemHandoff(token, host);
  if (redeemed.outcome !== "ok" || !("userId" in redeemed)) {
    return fail(redeemed.outcome, redeemed.outcome === "wrong_shelter" || redeemed.outcome === "used" ? "warn" : "log");
  }

  // A session for exactly the returned login: an admin-generated magic-link token, verified here on the cookie-bound client,
  // which writes the ordinary host-only auth cookies (no Domain).
  const tokenHash = await sessionTokenHashFor(redeemed.userId);
  if (!tokenHash) return fail("no_session_token", "warn");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
  if (error || data.user?.id !== redeemed.userId) {
    await supabase.auth.signOut();
    return fail("verify_failed", "warn");
  }

  // Ask again on arrival, as that login: a role at THIS shelter. The ordinary per-request checks stay the authority.
  const role = await loadSessionRole(supabase);
  if (!role) {
    await supabase.auth.signOut();
    return fail("no_role_here", "warn");
  }
  return NextResponse.json({ to: signedInLandingPath(role, null, await getPublicSiteState()) }, { headers: NO_STORE });
}
