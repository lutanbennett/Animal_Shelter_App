"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";
import { unexpectedFailure } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import { forgetWaitingAccessRequests } from "@/lib/status/access-requests";

/**
 * Ask to join this shelter (#rqoth t3). Asking needs no card, by nature: the asker holds no role here. What it does ask
 * is that the signed-in login (never an id from the browser) holds a role at ANOTHER shelter and none here; a login
 * with no role anywhere is already on the Security list by existing. The row is the only write, through the service
 * role (the table has no client grant, 0567). A declined request is not reopened by pressing again.
 */
export async function askToJoinShelter(): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const shelterId = await actingShelterId();
  if (!user || !shelterId) return { ok: false, error: t.accessRequested.cannotAsk };

  const { data: held } = await supabase.rpc("my_shelters");
  const shelters = (held ?? []) as { shelter_id: string }[];
  const here = shelters.some((s) => s.shelter_id === shelterId);
  if (here || shelters.length === 0) return { ok: false, error: t.accessRequested.cannotAsk };

  const { error } = await createAdminClient()
    .from("shelter_access_requests")
    .upsert({ user_id: user.id, shelter_id: shelterId }, { onConflict: "user_id,shelter_id", ignoreDuplicates: true });
  if (error) {
    return unexpectedFailure("access-requested.askToJoinShelter", error, t.common.somethingWentWrong);
  }
  forgetWaitingAccessRequests();
  revalidatePath("/access-requested");
  return { ok: true };
}
