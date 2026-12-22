import { createAdminClient } from "@/lib/supabase/admin";
import { adminEmailsOf } from "@/lib/google/shelter-drive-tokens";
import { send } from "@/lib/status/alerts";
import { shelterNamesOf } from "@/lib/shelter-settings";
import { dailyMailBody, holdingFacts } from "./notice";

/**
 * #emhld t10: while a shelter's Drive is disconnected, its Admins are mailed once a day with the count and the days left, so the
 * holding area is never quietly relied on. Reuses the status-alert sender (send) and the Admin lookup of the dead-token mail.
 * Counts only: no sender, subject or file name leaves the database. Not a permission.
 */
export async function runHoldingDailyNotice(origin: string, due: { shelters: Set<string> } | null = null): Promise<{ shelterId: string; mailed: number; note: string }[]> {
  const db = createAdminClient();
  const { data: rows, error } = await db.from("drive_holding").select("shelter_id, disconnected_since, cap_bytes").not("disconnected_since", "is", null);
  if (error) throw new Error(`Could not read drive_holding: ${error.message}`);
  const out: { shelterId: string; mailed: number; note: string }[] = [];
  for (const h of rows ?? []) {
    const shelterId = h.shelter_id as string;
    if (due && !due.shelters.has(shelterId)) continue; // not this shelter's morning (worker/morning.mjs)
    const { data: held } = await db.from("held_files").select("size_bytes").eq("shelter_id", shelterId).is("filed_at", null);
    const waiting = held?.length ?? 0;
    if (waiting === 0) { out.push({ shelterId, mailed: 0, note: "nothing waiting" }); continue; }
    const bytes = (held ?? []).reduce((n, r) => n + Number(r.size_bytes ?? 0), 0);
    const facts = holdingFacts({ waiting, waiting_bytes: bytes, disconnected_since: h.disconnected_since as string, cap_bytes: Number(h.cap_bytes) });
    const to = await adminEmailsOf(shelterId).catch(() => []);
    if (!to.length) { out.push({ shelterId, mailed: 0, note: "no admin address" }); continue; }
    const names = await shelterNamesOf(shelterId);
    const body = dailyMailBody(names.displayName, facts, `${origin}/admin`);
    const sent = await send({ subject: `${names.displayName}: files are waiting for Google Drive`, text: body, html: `<p>${body.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>` }, to, origin, names, shelterId);
    out.push({ shelterId, mailed: sent.sent.length, note: sent.note ?? "" });
  }
  return out;
}
