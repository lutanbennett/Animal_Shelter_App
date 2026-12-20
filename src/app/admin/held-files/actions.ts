"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { hasAdminRole } from "@/lib/auth/require-admin";
import { drainThisShelter } from "@/lib/holding/drain-sweep";

const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

/**
 * "Try again now": the same drain the timer and a reconnection run, for this shelter only, a few files at a time. It checks the connection first and
 * skips a shelter whose Drive still does not work, writing nothing; a pass never files a file twice (the drain files under the held row's own id), so
 * pressing it twice is harmless. Admin only. It answers in words; the page re-renders with each file's own last reason.
 */
export async function tryHeldFilesAgain(requestId: string): Promise<ActionResult<{ message?: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<{ message?: string }>("heldFiles.tryAgain", write(t), { id: requestId, action: "heldFiles.tryAgain", db: supabase }, async () => {
    if (!(await hasAdminRole())) return { ok: false, error: t.admin.security.errors.adminAccessRequired };
    const pass = await drainThisShelter();
    revalidatePath("/admin/held-files");
    const h = t.admin.heldFiles;
    if (pass.skipped) return { ok: true, message: h.stillDisconnected };
    return { ok: true, message: h.tried(pass.filed ?? 0, pass.failed ?? 0, pass.left ?? 0) };
  });
}
