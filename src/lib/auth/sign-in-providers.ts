/**
 * The sign-in providers the login screen offers, in one place (#othsg,
 * docs/decisions/2026-11-30-microsoft-signin-beside-google.md).
 *
 * Supabase Auth runs several providers at once, so every shelter gets every
 * button: a shelter on Gmail and a shelter on Outlook run the same build with
 * nothing to configure per customer.
 *
 * WHICH PROVIDER A PERSON SIGNED IN WITH IS NOT A PERMISSION. Nothing may read
 * it to grant or deny anything: what a login can do is decided by its cards
 * alone (CLAUDE.md). It decides which OAuth flow to start, which message to
 * show if that flow fails, and the label on an access request. Nothing else.
 */
export const SIGN_IN_PROVIDERS = ["google", "azure"] as const;
export type SignInProvider = (typeof SIGN_IN_PROVIDERS)[number];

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

/** Which buttons to draw. Google is always true: it was the only way in before this list, and stays so. */
export type OfferedProviders = { google: true; azure: boolean };

/** Reads Supabase Auth's `/auth/v1/settings` reply; anything unreadable offers Google alone. */
export function providersFromSettings(settings: unknown): OfferedProviders {
  const external = (settings as { external?: Record<string, unknown> } | null)?.external;
  return { google: true, azure: external?.azure === true };
}

/**
 * A shelter's stored choice (shelters.sign_in_providers, 0455), read defensively. null means "every provider the
 * environment offers", and so does anything unreadable: an error, an empty array, or a list naming nothing known.
 * Never "none" (#prvpk guard 3).
 */
export function shelterChoice(value: unknown): SignInProvider[] | null {
  if (!Array.isArray(value)) return null;
  const known = SIGN_IN_PROVIDERS.filter((p) => value.includes(p));
  return known.length ? known : null;
}

/**
 * THE ONE INTERSECTION (#prvpk). A shelter may hide a provider the environment has on, and can never show one it has
 * off: per provider, environment offers it AND (choice is null OR choice contains it). Then the floor: if that leaves
 * nothing, Google. Every caller goes through here, so no caller can skip the floor.
 */
export function offeredFor(environment: OfferedProviders, choice: readonly SignInProvider[] | null): OfferedProviders {
  const pick = (p: SignInProvider) => environment[p] && (choice === null || choice.includes(p));
  const out: OfferedProviders = { google: pick("google"), azure: pick("azure") };
  return out.google || out.azure ? out : { google: true, azure: false };
}

/**
 * The two save guards (#prvpk 1 and 2), pure so they are tested. Returns the refusal, or null when the save may go
 * ahead. `ownProvider` is the provider of the session doing the save; null when it cannot be read (an email login
 * has "email"), in which case only guard 1 applies. This reads the saver's own provider to protect THEM from locking
 * themself out; it grants or denies nothing to anyone.
 */
export function choiceRefusal(choice: readonly string[], ownProvider: string | null): "empty" | "unknown" | "ownProvider" | null {
  if (choice.length === 0) return "empty";
  if (choice.some((c) => !(SIGN_IN_PROVIDERS as readonly string[]).includes(c))) return "unknown";
  if (ownProvider && (SIGN_IN_PROVIDERS as readonly string[]).includes(ownProvider) && !choice.includes(ownProvider)) return "ownProvider";
  return null;
}
