import { NextResponse, type NextRequest } from "next/server";
import { completeSignIn } from "@/lib/auth/complete-sign-in";
import { createClient } from "@/lib/supabase/server";
import { signInFailureLog } from "@/lib/auth/callback-refusal";
import { getSiteOrigin } from "@/lib/site-origin";

/**
 * Return leg for an emailed sign-in link (#lnkbr, docs/decisions/2026-12-04-signin-link-any-browser.md). The mail carries the
 * link's token hash and this route verifies it with verifyOtp, which needs nothing from the browser that asked for the link, so
 * it works from the Gmail app, a phone or any other browser. The old link went through Supabase's verify endpoint and came back to
 * /auth/callback as a PKCE code, which only the requesting browser could finish.
 * Only a magiclink or a recovery is accepted here, so this route cannot be used to confirm a signup or an email change. A recovery
 * always lands on "choose a new password" (RECOVERY_LANDING), never on the app (docs/decisions/2026-12-09-reset-link-any-browser.md).
 * Failure names no method and says nothing about the address (/login?error=email_link).
 */
export async function GET(request: NextRequest) {
  const origin = (await getSiteOrigin())?.origin ?? request.nextUrl.origin;
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (!tokenHash || (type !== "magiclink" && type !== "recovery")) {
    return NextResponse.redirect(`${origin}/login?error=email_link`);
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) {
    console.warn(signInFailureLog("confirm", "verify", { type, error_code: error.code, status: String(error.status ?? ""), description: error.message }));
    return NextResponse.redirect(`${origin}/login?error=email_link`);
  }
  return completeSignIn(request, supabase, origin, { recovery: type === "recovery" });
}
