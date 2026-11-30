import "server-only";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createAdminClient } from "@/lib/supabase/admin";
import { shelterChoice, type SignInProvider } from "./sign-in-providers";

/**
 * The serving shelter's own choice of sign-in buttons (shelters.sign_in_providers, 0455; #prvpk). The login page is
 * signed out, so this is a service-role read keyed by actingShelterId() (the Worker's shelter header; DEV_SHELTER_ID on
 * next dev), exactly as shelterNames() reads display_name. Reads one presentation column of the shelter being served
 * and nothing about any person.
 *
 * null means "every provider the environment offers", and EVERY failure returns null: no request scope, no shelter
 * (the platform front door), an error, a slow read (1.5 s) or an unreadable value. Never "nothing" (guard 3).
 */
export async function shelterSignInChoice(): Promise<SignInProvider[] | null> {
  let shelterId: string | null = null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return null;
  }
  if (!shelterId) return null;
  try {
    const read = createAdminClient({ shelterId })
      .from("shelters")
      .select("sign_in_providers")
      .eq("id", shelterId)
      .abortSignal(AbortSignal.timeout(1500))
      .maybeSingle();
    const { data, error } = await read;
    if (error) return null;
    return shelterChoice(data?.sign_in_providers);
  } catch {
    return null;
  }
}
