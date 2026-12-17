"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import type { ActionResult } from "@/lib/action-result";

/** Deletes the size-ledger rows the last check found dead. Asks files.dead_links at edit, as clear_dead_drive_sizes() does (0555). */
export async function clearDeadSizes(): Promise<ActionResult> {
  const { t } = await getT();
  const perms = await loadPermissions();
  if (!perms || !can(perms, "files.dead_links", "edit")) return { ok: false, error: t.refusals["drive_links.not_allowed"]() };
  const supabase = await createClient();
  const { error } = await supabase.rpc("clear_dead_drive_sizes");
  if (error) return dbRefusal("clearDeadSizes", error, t);
  revalidatePath("/management/drive-links");
  return { ok: true };
}
