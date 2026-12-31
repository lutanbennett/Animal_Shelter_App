"use server";

// write-requests: replay-safe -- asks GoTrue to email a recovery link before any session exists, so there is nothing to
// claim as; a second run sends a second email, bounded by Supabase's own rate limit, and changes nothing in the app
// database. docs/decisions/2026-11-01-write-paths-tail-b.md, section 3.

import { cookies } from "next/headers";
import { callbackUrl, NEXT_COOKIE_PATH } from "@/lib/auth/next-cookie";
import { PROVIDER_COOKIE } from "@/lib/auth/sign-in-providers";
import { getSiteOrigin } from "@/lib/site-origin";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { makeThrottle } from "@/lib/platform/enquiry";
import { callerKey } from "@/lib/platform/caller-key";
import { dbErrorText } from "@/lib/db-error-text";

const byAddress = makeThrottle(3, 10 * 60 * 1000);
const byClient = makeThrottle(10, 10 * 60 * 1000);

export type ForgotPasswordState = { error: string } | { sent: true } | undefined;

/**
 * Asks Supabase to email a recovery link. The link returns to
 * /auth/callback, which exchanges it for a session and sends the person
 * on to /account/password?reset=1 to choose a new password. The reply is
 * the same whether or not the address has an account, so the form can't
 * be used to find out who has a login; Supabase's own rate limit applies.
 * Emails only go out once the project has an SMTP provider (README).
 */
export async function requestPasswordReset(
  _state: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const { t } = await getT();
  const email = formData.get("email");
  if (typeof email !== "string" || !email.trim()) {
    return { error: t.login.forgot.errors.emailRequired };
  }

  // Over the limit: the ordinary reply and nothing sent (CR-05).
  if (!byClient(await callerKey()) || !byAddress(email.trim().toLowerCase())) return { sent: true };

  // No destination travels with the link: the callback learns it is a recovery from the exchange itself (#rstsk), and the
  // URL handed over stays bare (#nxtqs). A leftover "which provider" cookie from an earlier sign-in is dropped, so a reset
  // link that fails is not reported as a failed Google or Microsoft sign-in.
  const origin = await requestOrigin();
  // Expired with set() rather than removed by name: a browser cookie, not a row, and expiring it twice is the same as once.
  (await cookies()).set(PROVIDER_COOKIE, "", { path: NEXT_COOKIE_PATH, maxAge: 0 });

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: callbackUrl(origin),
  });
  // A rate-limit or config error is worth showing; "user not found" is
  // deliberately not distinguished from success.
  if (error && !/not found/i.test(error.message)) return { error: await dbErrorText("login.forgot", error) };
  return { sent: true };
}

/** Where the recovery link returns to — see requestOrigin() in ../actions.ts. */
async function requestOrigin() {
  return (await getSiteOrigin())?.origin ?? "http://localhost:3000";
}
