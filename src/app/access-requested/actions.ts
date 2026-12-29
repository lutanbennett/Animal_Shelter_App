"use server";

import { revalidatePath } from "next/cache";
import { unexpectedFailure, type ActionResult } from "@/lib/action-result";
import { reopenJoinRequest } from "@/lib/auth/join-requests";
import { getT } from "@/lib/i18n/get-t";
import { forgetWaitingAccessRequests } from "@/lib/status/access-requests";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";

/**
 * Ask again after a refusal (#pgchk t125, Lutan 2026-12-29). It needs no card: the asker holds no role here. The login and
 * shelter come from the server, never the browser, and it only reopens a declined row, at most three times a day.
 */
export async function askAgain(): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const shelterId = await actingShelterId();
  if (!auth.user || !shelterId) return { ok: false, error: t.accessRequested.failedBody };

  const { data: held } = await supabase.rpc("my_shelters");
  if (((held ?? []) as { shelter_id: string }[]).some((s) => s.shelter_id === shelterId)) {
    return { ok: false, error: t.accessRequested.failedBody };
  }
  const result = await reopenJoinRequest(auth.user.id, shelterId);
  if (result === "limit") return { ok: false, error: t.accessRequested.askLimit };
  if (result === "failed") return unexpectedFailure("access-requested.askAgain", "reopen failed", t.common.somethingWentWrong);
  forgetWaitingAccessRequests();
  revalidatePath("/access-requested");
  return { ok: true };
}
