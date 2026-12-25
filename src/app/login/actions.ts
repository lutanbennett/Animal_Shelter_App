"use server";

// write-requests: replay-safe -- signs a person in (GoTrue) or starts Google or Microsoft sign-in before any session exists, so
// claim_write_request() has no auth.uid() to claim as; a second run makes a second session and changes nothing in the
// app database. docs/decisions/2026-11-01-write-paths-tail-b.md, section 3. requestSignInLink (#39ov2) is the same: it asks GoTrue
// to mail a link before any session exists; a second run mails a second link, bounded by the relay's limits, and writes nothing.

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { NEXT_COOKIE, callbackUrl, nextCookieOptions } from "@/lib/auth/next-cookie";
import { loadSessionRole, signedInLandingPath } from "@/lib/auth/app-access";
import { getPublicSiteState } from "@/lib/public-site-request";
import { CHOOSER_PATH, isChooserPath } from "@/lib/auth/chooser-path";
import { frontDoorLanding, onFrontDoor } from "@/lib/auth/front-door";
import { ACCESS_REQUESTED_PATH, safeNextPath } from "@/lib/auth/next-path";
import { EMAIL_LINK_COOKIE_VALUE, PROVIDER_COOKIE, PROVIDER_ERROR_CODE, oauthOptions, signInProvider } from "@/lib/auth/sign-in-providers";
import { offeredSignInProviders } from "@/lib/auth/offered-providers";
import { mayReceiveSignInLink } from "@/lib/auth/sign-in-link";
import { ADOPTER_PATH, loadAdopterScope } from "@/lib/adopter/scope";
import { makeThrottle } from "@/lib/platform/enquiry";
import { callerKey } from "@/lib/platform/caller-key";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";

/** `email` comes back with an error so the box is not emptied (a form action resets uncontrolled fields). */
export type LoginState = { error: string; email?: string } | undefined;

// Request limits of their own (CR-05), in memory like the public forms: one server on the Pi. Per address and per client.
const passwordByAddress = makeThrottle(10, 10 * 60 * 1000);
const passwordByClient = makeThrottle(30, 10 * 60 * 1000);
const linkByAddress = makeThrottle(3, 10 * 60 * 1000);
const linkByClient = makeThrottle(10, 10 * 60 * 1000);

export async function login(
  _state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  // Over the limit: the ordinary failure text, never a lockout notice that would say the address exists (CR-05).
  if (!passwordByClient(await callerKey()) || !passwordByAddress(String(email ?? "").trim().toLowerCase())) {
    const { t } = await getT();
    return { error: t.login.errors.signInFailed, email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const { t } = await getT();
    return {
      error:
        error.code === "invalid_credentials"
          ? t.login.errors.badCredentials
          : t.login.errors.signInFailed,
      email,
    };
  }

  // An archived login, or one never given a role, is refused here as
  // Google sign-in refuses it (src/app/auth/callback/route.ts): the
  // password was right, but the session would open nothing — and on a
  // locked site it would still get past the lock.
  const role = await loadSessionRole(supabase);
  if (!role?.entersApp && (await loadAdopterScope(supabase))) redirect(ADOPTER_PATH);
  // The platform front door (#fdsgn): no shelter here by design, so a role-less login is asked what it holds ACROSS shelters.
  if (!role && (await onFrontDoor())) {
    const landing = await frontDoorLanding(supabase, safeNextPath(formData.get("next") as string));
    if (landing) redirect(landing);
    await supabase.auth.signOut();
    const { t } = await getT();
    return { error: t.login.errors.nothingOnPlatform, email };
  }
  // The shelter chooser (#apxld) is the one place a login with no role here may go: it holds roles at shelters, not at this host.
  if (!role && isChooserPath(safeNextPath(formData.get("next") as string)) && !(await actingShelterId())) redirect(CHOOSER_PATH);
  if (!role) {
    // A login with no role at this shelter is an access request, or holds a role at another shelter: either way it is
    // told what is true and stays signed in (#rqoth.t5). It used to be signed out again with a refusal it could do
    // nothing about, so the person never saw that they had asked for anything.
    if (await actingShelterId()) redirect(ACCESS_REQUESTED_PATH);
    await supabase.auth.signOut();
    const { t } = await getT();
    // No shelter on the request means this host is not registered in shelter_hosts: the site is not set up, and the account is fine (#hostx).
    return { error: t.login.errors.siteNotSetUp, email };
  }

  // Back to the page that sent them to sign in, if any (the form carries
  // /login?next=… as a hidden field); src/lib/auth/next-path.ts. A public
  // viewer lands on the home page instead (src/lib/auth/app-access.ts).
  redirect(signedInLandingPath(role, safeNextPath(formData.get("next") as string), await getPublicSiteState()));
}

/**
 * Starts an OAuth sign-in via Supabase Auth (PKCE): Google, or Microsoft ("azure"), from
 * the form's hidden `provider` field. An unknown or absent value is Google, exactly as
 * before the second button (src/lib/auth/sign-in-providers.ts). The server client writes
 * the code-verifier cookie here; src/app/auth/callback/route.ts exchanges the returned
 * code for a session and checks the user has a user_roles row before letting them in.
 * `next` (the page that sent them to sign in) rides in a cookie, never on the callback URL
 * (src/lib/auth/next-cookie.ts); so does the provider, which only picks the error message.
 */
export async function signInWithProvider(formData: FormData) {
  const provider = signInProvider(formData.get("provider"));
  const next = safeNextPath(formData.get("next") as string);
  const origin = await requestOrigin();
  // No query on the callback URL: Supabase matches it against exact allow-list entries and a miss silently
  // sends the person to SITE_URL (#nxtqs). The destination rides in a short-lived cookie instead.
  const jar = await cookies();
  if (next) jar.set(NEXT_COOKIE, next, nextCookieOptions(origin));
  else jar.set(NEXT_COOKIE, "", { ...nextCookieOptions(origin), maxAge: 0 }); // expire a stale one; .delete( reads as a DB write to check-wrapped-write-paths
  jar.set(PROVIDER_COOKIE, provider, nextCookieOptions(origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: callbackUrl(origin),
      ...oauthOptions(provider),
    },
  });

  if (error || !data.url) {
    redirect(`/login?error=${PROVIDER_ERROR_CODE[provider]}`);
  }

  redirect(data.url);
}

export type SignInLinkState = { sent: true } | { error: string } | undefined;

/** Mail for an address that may NOT receive a link goes to this, which GoTrue refuses (no such login, shouldCreateUser false). */
const NO_ONE = "no-such-login@example.invalid";
/** Every answer takes at least this long, so the time taken does not say whether a link was mailed. */
const ANSWER_FLOOR_MS = 3000;

/**
 * Emails a sign-in link (#39ov2; docs/decisions/2026-12-01-signin-link-build.md). Only where this shelter's choice and the
 * environment offer it (offeredSignInProviders().email), and only to an address on a staff record in this shelter
 * (mayReceiveSignInLink). THE ANSWER LEAKS NOTHING: every address gets the same reply, the same cookies (the PKCE verifier is
 * written by a GoTrue call made for EVERY address, a refused one aimed at NO_ONE) and at least the same time. Which address
 * was mailed is never shown, and a failure to mail (the relay's daily limit, 429) is logged, not shown, because showing it
 * only for a staff address would say it is one; the "sent" text itself says what to do if nothing arrives. No retry: a
 * retry would spend the relay's 100-a-day allowance on mail that has already failed.
 * The link returns to /auth/callback, which exchanges it in THIS browser (PKCE) and applies the same role check as Google.
 */
export async function requestSignInLink(_state: SignInLinkState, formData: FormData): Promise<SignInLinkState> {
  const started = Date.now();
  const { t } = await getT();
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return { error: t.login.signInLink.errors.emailRequired };
  if (!(await offeredSignInProviders()).email) return { error: t.login.signInLink.errors.unavailable };

  // Over the limit: the same "sent" reply after the same wait, nothing mailed, so a refusal says nothing about the address.
  if (!linkByClient(await callerKey()) || !linkByAddress(email.toLowerCase())) {
    const left = ANSWER_FLOOR_MS - (Date.now() - started);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    return { sent: true };
  }

  const origin = await requestOrigin();
  const next = safeNextPath(formData.get("next") as string);
  const jar = await cookies();
  if (next) jar.set(NEXT_COOKIE, next, nextCookieOptions(origin));
  else jar.set(NEXT_COOKIE, "", { ...nextCookieOptions(origin), maxAge: 0 });
  jar.set(PROVIDER_COOKIE, EMAIL_LINK_COOKIE_VALUE, nextCookieOptions(origin));

  const allowed = await mayReceiveSignInLink(email);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: allowed ? email : NO_ONE,
    options: { shouldCreateUser: false, emailRedirectTo: callbackUrl(origin) },
  });
  if (allowed && error) console.error("[login.requestSignInLink] not mailed:", error.status, error.code ?? error.message);

  const wait = ANSWER_FLOOR_MS - (Date.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  return { sent: true };
}

/**
 * Where Supabase sends the browser back to. The shared getSiteOrigin()
 * reads the real host (localhost, the laptop's LAN address from a phone,
 * or the Cloudflare domain) and only assumes https outside development —
 * a local copy here used to guess https for any non-localhost host, which
 * sent phones to https://192.168.x.x:3000/auth/callback, not on Supabase's
 * redirect allow-list, so they were bounced to the Site URL (localhost).
 */
async function requestOrigin() {
  return (await getSiteOrigin())?.origin ?? "http://localhost:3000";
}
