"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { getDriveClient } from "@/lib/google/drive";
import { refreshDeceasedArchiveIfNeeded } from "@/lib/archive/refresh-deceased-archive";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { noteTagFailure, syncNoteTagPicks } from "@/lib/note-tags/sync";
import type { NoteTag } from "@/lib/note-tags/text";
import { isIsoDate, isFutureDate } from "@/lib/placements/dates";
import {
  isAdoptionUpdateChannel,
} from "@/lib/adoption-updates/options";

export type AdoptionUpdateInput = {
  /** YYYY-MM-DD */
  receivedOn: string;
  /** A contacts id, or null when nobody is recorded. */
  senderContactId: string | null;
  channel: string;
  note: string | null;
  /** The residents picked from the # list in the note; null when the box did not offer tagging (links are left alone). */
  noteTags?: NoteTag[] | null;
  /** Publishes to the internet. Only ever true when a person ticked it (0214). */
  sharePublicly: boolean;
  /** The words the adopter agreed to publish. Never the staff note. */
  publicStory: string | null;
  /** One word, typed by hand. */
  publicFirstName: string | null;
  /** The form is sending at least one picture with this save. The files follow on their own requests, so it is told. */
  withPictures?: boolean;
};

function revalidateResident(residentId: string) {
  revalidatePath(`/residents/${residentId}`);
  revalidatePath(`/residents/${residentId}/adoption-updates`);
  revalidatePath(`/residents/${residentId}/photos`);
  // The public pages that show a ticked update: untick must take it off them now.
  revalidatePath("/adopt");
  revalidatePath("/r/[code]", "page");
}

/**
 * Records an update from an adopter, or corrects one (`updateId`). Returns
 * the row's id so the form can then send the photos through the resident
 * photo route, tagged with it. The photos come after the row on purpose:
 * record_attachment tags a photo in the same insert that records it, so it
 * needs an update to point at.
 *
 * Only for a resident that has been adopted at some point — currently, or
 * adopted and since returned (the news from their time away still
 * belongs on the record). 0097 leaves that rule to the feature.
 */
export async function saveAdoptionUpdate(
  residentId: string,
  updateId: string | null,
  input: AdoptionUpdateInput,
  requestId: string,
): Promise<ActionResult<{ id: string }>> {
  const { t } = await getT();
  const e = t.adoptionUpdates.errors;
  const supabase = await createClient();
  return runWriteAction<{ id: string }>("adoptionUpdates.save", { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave }, { id: requestId, action: "adoptionUpdates.save", db: supabase }, async () => {
    const [perms, { count: adoptCount, error: adoptError }] = await Promise.all([
      loadPermissions(),
      supabase
        .from("placement_history")
        .select("id", { count: "exact", head: true })
        .eq("resident_id", residentId)
        .eq("placement_type", "Adopt"),
    ]);
    if (!can(perms, "resident.adoption_news")) return { ok: false, error: e.notAuthorized };
    if (adoptError) throw adoptError;
    if (!adoptCount) return { ok: false, error: e.neverAdopted };

    if (!isIsoDate(input.receivedOn)) return { ok: false, error: e.dateRequired };
    if (isFutureDate(input.receivedOn, new Date())) return { ok: false, error: e.dateInFuture };
    if (!isAdoptionUpdateChannel(input.channel)) return { ok: false, error: e.channelRequired };

    const publicStory = input.publicStory?.trim() || null;
    const publicFirstName = input.publicFirstName?.trim() || null;
    if (publicFirstName && (/\s/.test(publicFirstName) || publicFirstName.length > 40)) {
      return { ok: false, error: e.firstNameOneWord };
    }
    // Words, a picture, or both (Lutan, 2026-12-19). A picture still needs its own approval before anything is public.
    if (input.sharePublicly && !publicStory) {
      let hasPicture = input.withPictures === true;
      if (!hasPicture && updateId) {
        const { count, error: picError } = await supabase
          .from("attachments")
          .select("id", { count: "exact", head: true })
          .eq("adoption_update_id", updateId)
          .eq("owner_id", residentId);
        if (picError) throw picError;
        hasPicture = (count ?? 0) > 0;
      }
      if (!hasPicture) return { ok: false, error: e.storyRequired };
    }

    const row = {
      received_on: input.receivedOn,
      sender_contact_id: input.senderContactId || null,
      channel: input.channel,
      note: input.note?.trim() || null,
      share_publicly: input.sharePublicly,
      public_story: publicStory,
      public_first_name: publicFirstName,
    };

    const { data, error } = updateId
      ? await supabase
          .from("adoption_updates")
          .update(row)
          .eq("id", updateId)
          .eq("resident_id", residentId)
          .select("id")
          .returns<{ id: string }[]>()
      : await supabase
          .from("adoption_updates")
          .insert({ ...row, resident_id: residentId })
          .select("id")
          .returns<{ id: string }[]>();
    if (error) throw error;
    const saved = data?.[0];
    if (!saved) return { ok: false, error: e.notFound };

    if (input.noteTags) {
      const tagFailure = noteTagFailure(
        await syncNoteTagPicks(
          supabase,
          { table: "adoption_updates", column: "note", rowId: saved.id, residentId },
          input.noteTags,
          row.note,
        ),
        t.residents.tags,
      );
      if (tagFailure) return { ok: false, error: tagFailure };
    }

    revalidateResident(residentId);
    return { ok: true, id: saved.id };
  });
}

/**
 * Deletes an update and, first, every photo that came with it. The
 * foreign key refuses to delete an update that still has photos (0097),
 * and untagging them instead would pass the adopter's photos off as the
 * shelter's — so the confirm step says the photos go too.
 */
export async function deleteAdoptionUpdate(
  residentId: string,
  updateId: string,
  requestId: string,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.adoptionUpdates.errors;
  const supabase = await createClient();
  return runWriteAction("adoptionUpdates.delete", { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave }, { id: requestId, action: "adoptionUpdates.delete", db: supabase }, async () => {
    if (!can(await loadPermissions(), "resident.adoption_news")) return { ok: false, error: e.notAuthorized };

    const { data: photos, error: photosError } = await supabase
      .from("attachments")
      .select("id")
      .eq("adoption_update_id", updateId)
      .eq("owner_id", residentId)
      .returns<{ id: string }[]>();
    if (photosError) throw photosError;

    const drive = getDriveClient();
    for (const photo of photos ?? []) {
      const { data: driveFileId, error } = await supabase.rpc("delete_resident_photo", {
        p_attachment_id: photo.id,
      });
      if (error) throw error;
      if (driveFileId) {
        try {
          await drive.trashFile(driveFileId);
        } catch {
          // As in deletePhoto: the record is gone; an orphaned Drive file is
          // a cleanup matter, not a reason to fail the delete.
        }
      }
    }

    const { data: deleted, error } = await supabase
      .from("adoption_updates")
      .delete()
      .eq("id", updateId)
      .eq("resident_id", residentId)
      .select("id");
    if (error) throw error;
    if (!deleted?.length) return { ok: false, error: e.notFound };
    // The links went with the note: no foreign key can cascade across the note tables (0299).
    await supabase.from("resident_note_tags").delete().eq("source_table", "adoption_updates").eq("source_row_id", updateId);

    if ((photos ?? []).length > 0) await refreshDeceasedArchiveIfNeeded(supabase, t, residentId);
    revalidateResident(residentId);
    return { ok: true };
  });
}
