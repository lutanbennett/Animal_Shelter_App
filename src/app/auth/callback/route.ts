import { NextResponse, type NextRequest } from "next/server";
import { completeSignIn } from "@/lib/auth/complete-sign-in";
import { createClient } from "@/lib/supabase/server";
import { PROVIDER_COOKIE, failedSignInCode } from "@/lib/auth/sign-in-providers";
import { callbackRefusal, refusalCode, signInFailureLog } from "@/lib/auth/callback-refusal";
import { getSiteOrigin } from "@/lib/site-origin";
import { isRecoveryExchange } from "@/lib/auth/password-change";

/**
 * Return leg for "Continue with Google", "Continue with Microsoft" and an emailed sign-in link (#39ov2, requestSignInLink), all PKCE (see signInWithProvider in
 * src/app/login/actions.ts). Supabase redirects here with ?code=...; we
 * swap it for a session, then refuse anyone who has no user_roles row —
 * otherwise a stranger's Google account would land on /residents with a
 * session that every RLS policy rejects. Signing them out leaves the
 * auth.users row in place, so an admin can grant them a role from
 * /admin/security and they can simply try again.
 *
 * ?next= is where to land afterwards: the page a signed-out visitor was
 * bounced from (src/lib/auth/next-path.ts — the proxy sets it, the login
 * page threads it through signInWithProvider). Only a same-origin path is
 * honoured, so the parameter can't send anyone off-site. A password recovery
 * link needs no ?next=: the exchange itself says it is one (#rstsk).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Not request.nextUrl.origin: on the Pi that is http://localhost:3000,
  // because cloudflared forwards to 127.0.0.1 and these redirects are built
  // as strings, so Next emits them verbatim instead of normalising them to a
  // same-origin relative Location. A signed-in visitor was sent to
  // https://localhost:3000/my and went nowhere. getSiteOrigin() reads
  // NEXT_PUBLIC_SITE_URL, which scripts/pi/write-env.mjs pins to the Worker's
  // own route for the environment.
  const origin = (await getSiteOrigin())?.origin ?? request.nextUrl.origin;
  const code = searchParams.get("code");
  // What to name if this did not complete: from the cookie signInWithProvider or requestSignInLink set (an emailed link, #39ov2), no method named when absent (#lnkbr).
  // A refusal we can name gets its own message, and every failure leaves its reason in the server log (#nwsgn).
  const method = failedSignInCode(request.cookies.get(PROVIDER_COOKIE)?.value);
  const failed = `${origin}/login?error=${method}`;

  if (!code || searchParams.get("error")) {
    console.warn(signInFailureLog("callback", searchParams.get("error") ? "refused" : "no_code", {
      method,
      error: searchParams.get("error"),
      error_code: searchParams.get("error_code"),
      description: searchParams.get("error_description"),
    }));
    return NextResponse.redirect(`${origin}/login?error=${refusalCode(callbackRefusal(searchParams), method)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.warn(signInFailureLog("callback", "exchange", { method, error_code: error.code, status: String(error.status ?? ""), description: error.message }));
    return NextResponse.redirect(failed);
  }

  // A reset link always goes on to "choose a new password", whatever the cookies still say (#rstsk).
  return completeSignIn(request, supabase, origin, { recovery: isRecoveryExchange(data) });
}
