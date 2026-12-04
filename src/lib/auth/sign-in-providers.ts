/**
 * The sign-in providers the login screen offers, in one place (#othsg,
 * docs/decisions/2026-11-30-microsoft-signin-beside-google.md).
 *
 * Supabase Auth runs several providers at once. Which of them a shelter's login
 * page DRAWS is that shelter's own choice since #prvpk (shelters.sign_in_providers,
 * 0455; docs/decisions/2026-11-30-shelter-picks-its-sign-in-buttons.md), which
 * deliberately reverses #othsg's every-shelter-gets-every-button. Hiding a button
 * is not blocking a provider: providers are switched on per Supabase project.
 *
 * WHICH PROVIDER A PERSON SIGNED IN WITH IS NOT A PERMISSION. Nothing may read
 * it to grant or deny anything: what a login can do is decided by its cards
 * alone (CLAUDE.md). It decides which OAuth flow to start, which message to
 * show if that flow fails, and the label on an access request. Nothing else.
 */
export const SIGN_IN_PROVIDERS = ["google", "azure"] as const;
export type SignInProvider = (typeof SIGN_IN_PROVIDERS)[number];

/**
 * What a SHELTER chooses from (#39ov2): the OAuth providers above plus the emailed sign-in link. The link is not OAuth
 * (signInWithOtp, no provider redirect), so it is kept OUT of SIGN_IN_PROVIDERS, which shapes OAuth calls: no OAuth code can
 * be handed "email" by type. It is a member of the shelter's choice only, and three rules set it apart there:
 *   * OPT-IN: a null choice ("every provider") never includes it, because whether this environment's mail relay works is not
 *     something the app can read (docs/decisions/2026-12-01-signin-link-build.md).
 *   * NEVER THE ONLY DOOR: a choice must keep google or azure (choiceRefusal "noOAuth"; 0461's check; offeredFor's floor).
 *   * Like the others, NOT A PERMISSION: it decides whether a box is drawn and which message a failed link shows. Nothing else.
 */
export const SIGN_IN_CHOICES = [...SIGN_IN_PROVIDERS, "email"] as const;
export type SignInChoice = (typeof SIGN_IN_CHOICES)[number];

/** The provider cookie's value while an emailed link is in flight: picks the link's own failure message, nothing else. */
export const EMAIL_LINK_COOKIE_VALUE = "email";

/**
 * The `/login?error=` code for a sign-in that did not complete, from the provider cookie. An ABSENT or unknown cookie names no
 * method ("signin"): the return came to a browser that did not start the sign-in, so which button was pressed is not known,
 * and naming Google sent people to a button that could not help (#lnkbr).
 */
export function failedSignInCode(cookie: unknown): string {
  if (cookie === EMAIL_LINK_COOKIE_VALUE) return "email_link";
  return typeof cookie === "string" && (SIGN_IN_PROVIDERS as readonly string[]).includes(cookie) ? PROVIDER_ERROR_CODE[cookie as SignInProvider] : "signin";
}

/** Google is what every login used before this list existed, so anything unknown or absent stays Google. */
export const DEFAULT_SIGN_IN_PROVIDER: SignInProvider = "google";

export function signInProvider(value: unknown): SignInProvider {
  return typeof value === "string" && (SIGN_IN_PROVIDERS as readonly string[]).includes(value)
    ? (value as SignInProvider)
    : DEFAULT_SIGN_IN_PROVIDER;
}

/**
 * What Supabase's signInWithOAuth is asked for, per provider.
 * - Google: unchanged from before this list (`prompt=select_account`).
 * - Microsoft ("azure" in Supabase): `email` scope, because Supabase Auth refuses an
 *   Azure sign-in that returns no email; `prompt=select_account` so a person signed in
 *   to two Microsoft accounts chooses, as on Google.
 */
export function oauthOptions(provider: SignInProvider): { scopes?: string; queryParams: Record<string, string> } {
  return provider === "azure"
    ? { scopes: "email", queryParams: { prompt: "select_account" } }
    : { queryParams: { prompt: "select_account" } };
}

/** The `/login?error=` code for a flow that did not complete, so the message names the right company. */
export const PROVIDER_ERROR_CODE = { google: "google", azure: "microsoft" } as const satisfies Record<SignInProvider, string>;

/**
 * Which flow is in flight rides across the OAuth round trip in a cookie, beside
 * auth_next and for the same reason: the callback URL may carry no query (#nxtqs).
 * It only picks the error message; read it through signInProvider() like any input.
 */
export const PROVIDER_COOKIE = "auth_provider";

/**
 * Which buttons to draw. Since #prvpk a shelter may hide Google, so this is a boolean; the floor (at least one button,
 * and Google when nothing else is left) lives in offeredFor(), never in the type.
 */
export type OfferedProviders = { google: boolean; azure: boolean; email: boolean };

/** Reads Supabase Auth's `/auth/v1/settings` reply; anything unreadable offers Google alone. */
export function providersFromSettings(settings: unknown): OfferedProviders {
  const external = (settings as { external?: Record<string, unknown> } | null)?.external;
  return { google: true, azure: external?.azure === true, email: external?.email === true };
}

/**
 * A shelter's stored choice (shelters.sign_in_providers, 0455), read defensively. null means "every provider the
 * environment offers", and so does anything unreadable: an error, an empty array, or a list naming nothing known.
 * Never "none" (#prvpk guard 3).
 */
export function shelterChoice(value: unknown): SignInChoice[] | null {
  if (!Array.isArray(value)) return null;
  const known = SIGN_IN_CHOICES.filter((p) => value.includes(p));
  // A choice with no OAuth provider (0461 refuses one) reads as null: the emailed link is never the only door.
  return known.some((p) => p !== "email") ? known : null;
}

/**
 * THE ONE INTERSECTION (#prvpk). A shelter may hide a provider the environment has on, and can never show one it has
 * off: per provider, environment offers it AND (choice is null OR choice contains it). Then the floor: if that leaves
 * nothing, Google. Every caller goes through here, so no caller can skip the floor.
 */
export function offeredFor(environment: OfferedProviders, choice: readonly SignInChoice[] | null): OfferedProviders {
  const pick = (p: SignInProvider) => environment[p] && (choice === null || choice.includes(p));
  // The emailed link is opt-in: a null choice does not show it (SIGN_IN_CHOICES).
  const email = environment.email && choice !== null && choice.includes("email");
  const out: OfferedProviders = { google: pick("google"), azure: pick("azure"), email };
  return out.google || out.azure ? out : { google: true, azure: false, email };
}

/** What Settings → Sign-in buttons stores: null when every OAuth provider is chosen and the link is not, else the list. */
export function storedChoice(choice: readonly string[]): SignInChoice[] | null {
  const picked = SIGN_IN_CHOICES.filter((p) => choice.includes(p));
  return SIGN_IN_PROVIDERS.every((p) => picked.includes(p)) && !picked.includes("email") ? null : picked;
}

/**
 * The two save guards (#prvpk 1 and 2), pure so they are tested. Returns the refusal, or null when the save may go
 * ahead. `ownProviders` are the providers the saver's own login is linked to (app_metadata.provider and .providers):
 * the choice must keep at least one of them that is an OAuth sign-in button, or the saver could not get back in. An email-only
 * login has none, and then only guard 1 applies. This reads the saver's own providers to protect THEM from locking
 * themself out; it grants or denies nothing to anyone.
 */
export function choiceRefusal(
  choice: readonly string[],
  ownProviders: readonly string[],
): "empty" | "unknown" | "noOAuth" | "ownProvider" | null {
  if (choice.length === 0) return "empty";
  if (choice.some((c) => !(SIGN_IN_CHOICES as readonly string[]).includes(c))) return "unknown";
  // The emailed link alone is refused: it rests on a mail relay the app cannot see (#39ov2, 0461).
  if (!choice.some((c) => (SIGN_IN_PROVIDERS as readonly string[]).includes(c))) return "noOAuth";
  const mine = ownProviders.filter((p) => (SIGN_IN_PROVIDERS as readonly string[]).includes(p));
  if (mine.length && !mine.some((p) => choice.includes(p))) return "ownProvider";
  return null;
}
