"use server";

import { revalidatePath } from "next/cache";
import { databaseFailure, runWriteAction, type ActionResult } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { choiceRefusal, storedChoice } from "@/lib/auth/sign-in-providers";
import { writeShelterSignInChoice } from "@/lib/auth/shelter-sign-in-providers";

// Settings → Sign-in buttons (#prvpk). ONE write, through runWriteAction() (Pi failover (C)), so "/admin/sign-in-buttons" is on
// WRAPPED_WRITE_PATHS. shelters is service-role only (0382), so the save asks the card's activity, shelter.sign_in_providers
// (sign_in_settings, 0456), and nothing else; then writes ONE column of the serving shelter (actingShelterId(), never a shelter
// from the form) through the service role, in writeShelterSignInChoice() (recorded in docs/hard-coded-security-registry.json
// serviceRoleSites); this file holds no service-role client itself.
// The two guards run before the write: never an empty choice, never one hiding every provider the saver's own login uses.
// The saver's providers are read ONLY for that guard: which provider a person used is not a permission.

export type SignInButtonsState = ActionResult<{ success: string }> | undefined;

export async function saveSignInButtons(_state: SignInButtonsState, formData: FormData): Promise<SignInButtonsState> {
  const { t } = await getT();
  const s = t.admin.signInButtons;
  const supabase = await createClient();
  return runWriteAction<{ success: string }>(
    "signInButtons.save",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: writeRequestIdFrom(formData), action: "signInButtons.save", db: supabase },
    async () => {
      const perms = await loadPermissions();
      if (!can(perms, "shelter.sign_in_providers")) return { ok: false as const, error: s.notAllowed };
      const shelterId = await actingShelterId();
      if (!shelterId) return { ok: false as const, error: s.noShelter };

      const choice = formData.getAll("provider").map(String);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return { ok: false as const, error: s.notAllowed };
      const meta = user.app_metadata as { provider?: unknown; providers?: unknown };
      const own = [meta.provider, ...(Array.isArray(meta.providers) ? meta.providers : [])].filter((p): p is string => typeof p === "string");
      const refusal = choiceRefusal(choice, own);
      if (refusal === "empty") return { ok: false as const, error: s.refusedEmpty };
      if (refusal === "unknown") return { ok: false as const, error: s.refusedUnknown };
      if (refusal === "noOAuth") return { ok: false as const, error: s.refusedNoOAuth };
      if (refusal === "ownProvider") return { ok: false as const, error: s.refusedOwn };

      // Every OAuth provider chosen, without the emailed link, is stored as null ("every button"), so a provider added later shows
      // without anyone choosing again. The link is opt-in, so choosing it always stores the list (storedChoice).
      const error = await writeShelterSignInChoice(storedChoice(choice));
      if (error) return databaseFailure("signInButtons.save", error, t.common);
      revalidatePath("/admin/sign-in-buttons");
      revalidatePath("/login");
      revalidatePath("/login/request");
      return { ok: true as const, success: s.saved };
    },
  );
}
