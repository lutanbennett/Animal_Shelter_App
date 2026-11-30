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

/**
 * The one write of that column, for Settings → Sign-in buttons (src/app/admin/sign-in-buttons/actions.ts), which asks
 * can(perms, "shelter.sign_in_providers") (card sign_in_settings, 0456) and both #prvpk guards BEFORE calling this. It writes
 * only the column, only on actingShelterId(), never on a shelter from the caller. Returns the database error, if any.
 */
export async function writeShelterSignInChoice(value: SignInProvider[] | null): Promise<{ message: string; code?: string } | null> {
  const shelterId = await actingShelterId();
  if (!shelterId) return { message: "no shelter" };
  const { error } = await createAdminClient({ shelterId }).from("shelters").update({ sign_in_providers: value }).eq("id", shelterId);
  return error;
}
