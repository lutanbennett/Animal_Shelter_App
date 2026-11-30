import "server-only";
import { offeredFor, providersFromSettings, type OfferedProviders } from "./sign-in-providers";
import { shelterSignInChoice } from "./shelter-sign-in-providers";

/**
 * Which sign-in buttons this environment can honour, from Supabase Auth's own public
 * settings (`/auth/v1/settings`, read with the public anon key). The Microsoft button
 * is drawn only where the Azure provider is switched on, so a build reaching an
 * environment where nobody has enabled it yet shows no button that ends on Supabase's
 * raw "provider is not enabled" page (#othsg).
 *
 * This is configuration, not access: it says whether a provider exists in this
 * project, and reads nothing about the person. Google is always offered, as before,
 * so a failed or slow read can never take away the one way into production.
 *
 * Since #prvpk it is the serving shelter's buttons: the environment INTERSECTED with the shelter's own choice
 * (shelters.sign_in_providers) through offeredFor(), which applies the floor. Used by /login and /login/request.
 */
export async function offeredSignInProviders(): Promise<OfferedProviders> {
  const [environment, choice] = await Promise.all([environmentProviders(), shelterSignInChoice()]);
  return offeredFor(environment, choice);
}

/** What this Supabase project has switched on. Google is always in it, so a failed read never takes the one way in away. */
export async function environmentProviders(): Promise<OfferedProviders> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return providersFromSettings(null);
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 300 },
    });
    return providersFromSettings(res.ok ? await res.json() : null);
  } catch {
    return providersFromSettings(null);
  }
}
