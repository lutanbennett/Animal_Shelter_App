"use server";

import { uploadFileName } from "@/lib/google/drive-names";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import {
  ensureResidentAdoptionUpdateFolder,
  getDriveClient,
} from "@/lib/google/drive";
import { dateToYyyymmdd } from "@/lib/google/drive-client";
import { todayIso } from "@/lib/format";

/**
 * The staff side of the anonymous website update form (#adupd). A person reads what a visitor sent, chooses the animal
 * it is about and decides whether it goes on the website -- and Lutan's spec of 2026-12-05 is that this one review IS
 * the approval step for publishing: "That would also constitute the approval step for publishing." Nothing second.
 *
 * WHAT EACH PRESS ASKS FOR, and why the page draws it only when the login holds it:
 *   attach            resident.adoption_news at edit -- the activity saveAdoptionUpdate asks, so this cannot record
 *                     news the resident's own form would refuse.
 *   put on the website  text.approve for the words, enforced in the database by text_approval_stamp() (0346), and
 *                     photos.approve for the pictures, enforced by record_attachment (0309), which approves a photo on
 *                     save only for a login that may approve. A login holding the first and not the second attaches
 *                     the news and its photos wait in /photos/approve, which is the existing queue and is correct.
 *   decline           resident.adoption_news at edit. It writes nothing to any animal's record.
 */

export type AttachInput = {
  residentId: string;
  /** Publishes to the internet. Only ever true when a person ticked it (0214). */
  sharePublicly: boolean;
  /** The words to show on the website. The visitor's, edited by staff; never the staff note. */
  publicStory: string | null;
  /** One word, typed by hand. */
  publicFirstName: string | null;
};

function revalidateAll(residentId: string) {
  revalidatePath("/website-updates");
  revalidatePath(`/residents/${residentId}`);
  revalidatePath(`/residents/${residentId}/adoption-updates`);
  revalidatePath(`/residents/${residentId}/photos`);
  revalidatePath("/adopt");
  revalidatePath("/r/[code]", "page");
}

/**
 * Attaches a waiting submission to an animal: writes the adoption_updates row, moves each photo out of the website
 * staging folder onto the resident (the file keeps its Drive id, the upload-centre pattern), and marks the submission
 * attached. Every step is this login's own client, so RLS and the card tests decide, not this file.
 */
export async function attachWebsiteUpdate(
  submissionId: string,
  input: AttachInput,
  requestId: string,
): Promise<ActionResult<{ updateId: string }>> {
  const { t } = await getT();
  const e = t.websiteUpdate.inbox.errors;
  const supabase = await createClient();
  return runWriteAction<{ updateId: string }>(
    "websiteUpdates.attach",
    {
      somethingWentWrong: t.common.somethingWentWrong,
      saveUnknown: t.common.saveUnknown,
      reloadToSave: t.common.reloadToSave,
    },
    { id: requestId, action: "websiteUpdates.attach", db: supabase },
    async () => {
      const perms = await loadPermissions();
      if (!can(perms, "resident.adoption_news", "edit"))
        return { ok: false, error: e.notAuthorized };
      if (!input.residentId) return { ok: false, error: e.residentRequired };

      const publicStory = input.publicStory?.trim() || null;
      const publicFirstName = input.publicFirstName?.trim() || null;
      if (
        publicFirstName &&
        (/\s/.test(publicFirstName) || publicFirstName.length > 40)
      ) {
        return { ok: false, error: t.adoptionUpdates.errors.firstNameOneWord };
      }
      const publishing = input.sharePublicly;
      // Naming a public state at all needs text.approve: the database refuses it otherwise (0346), and the page does
      // not draw the tick box without it. Asked here too so a stale page cannot get past the control.
      if (publishing && !can(perms, "text.approve"))
        return { ok: false, error: e.notAuthorized };

      const { data: subs, error: subError } = await supabase
        .from("adoption_update_submissions")
        .select("id, created_at, note, matched_contact_id, state")
        .eq("id", submissionId)
        .in("state", ["new", "quarantined"])
        .limit(1)
        .returns<
          {
            id: string;
            created_at: string;
            note: string | null;
            matched_contact_id: string | null;
            state: string;
          }[]
        >();
      if (subError) throw subError;
      const submission = subs?.[0];
      if (!submission) return { ok: false, error: e.notFound };

      // The same rule the resident's own form applies: news belongs only to an animal that has been adopted at some
      // point -- currently, or adopted and since returned (0097 leaves that to the feature).
      const { count: adoptCount, error: adoptError } = await supabase
        .from("placement_history")
        .select("id", { count: "exact", head: true })
        .eq("resident_id", input.residentId)
        .eq("placement_type", "Adopt");
      if (adoptError) throw adoptError;
      if (!adoptCount) return { ok: false, error: e.neverAdopted };

      const { data: residents, error: residentError } = await supabase
        .from("residents")
        .select("id, name, resident_code, drive_folder_id")
        .eq("id", input.residentId)
        .limit(1)
        .returns<
          {
            id: string;
            name: string;
            resident_code: string;
            drive_folder_id: string | null;
          }[]
        >();
      if (residentError) throw residentError;
      const resident = residents?.[0];
      if (!resident) return { ok: false, error: e.notFound };

      // The day the visitor sent it, on the shelter's calendar rather than the server's.
      const receivedOn = todayIso(Date.parse(submission.created_at));

      const { count: photoCount, error: photoCountError } = await supabase
        .from("adoption_update_submission_files")
        .select("id", { count: "exact", head: true })
        .eq("submission_id", submissionId)
        .is("attachment_id", null);
      if (photoCountError) throw photoCountError;
      // Words, a picture, or both (Lutan, 2026-12-19): sharing needs the story or at least one picture to show.
      if (publishing && !publicStory && (photoCount ?? 0) === 0)
        return { ok: false, error: e.storyRequired };
      if ((photoCount ?? 0) > 0 && !can(perms, "photos.resident_publish")) {
        return { ok: false, error: e.cannotFilePhotos };
      }

      const { data: created, error } = await supabase
        .from("adoption_updates")
        .insert({
          resident_id: input.residentId,
          received_on: receivedOn,
          // Whoever the email matched, when it matched anyone. Null on an anonymous or quarantined one, which is what
          // sender_contact_id has always meant: "nobody recorded" (0097).
          sender_contact_id: submission.matched_contact_id,
          // Its own channel, not 'app': 'app' is the signed-in portal, and both paths run side by side (0483).
          channel: "website",
          note: submission.note,
          share_publicly: input.sharePublicly,
          public_story: publicStory,
          public_first_name: publicFirstName,
          // Named only when publishing. Omitted it is NULL -- not read yet -- and the row stays out of
          // public_adoption_updates (0346).
          ...(input.sharePublicly ? { text_approval: "public_ok" } : {}),
        })
        .select("id")
        .returns<{ id: string }[]>();
      if (error) throw error;
      const update = created?.[0];
      if (!update) return { ok: false, error: e.notFound };

      // The photos. Each one moves from the dated website-staging folder into the resident's own adoption-update
      // folder and keeps its Drive id, then record_attachment tags it with the update in the same insert that records
      // it -- so there is never an untagged adopter photo, even for a moment (0097).
      // Filing a resident photo outside Medical publishes it, so the database folder guard asks
      // can_publish_resident_photos() -- photos.resident_publish (0152/0278). Asked HERE, before Drive is touched and
      // before the update row exists, so a login without it gets words rather than a raw 42501 and a half-done attach.
      const { data: files, error: filesError } = await supabase
        .from("adoption_update_submission_files")
        .select("id, drive_file_id, file_name, uploaded_at, mime_type")
        .eq("submission_id", submissionId)
        .is("attachment_id", null)
        .returns<
          {
            id: string;
            drive_file_id: string;
            file_name: string;
            uploaded_at: string;
            mime_type: string;
          }[]
        >();
      if (filesError) throw filesError;

      const attachmentIds: string[] = [];
      // The words are already saved, so a failure in the photo step must not leave a published update beside a
      // submission still waiting: a second press would make a duplicate (CR-23). Roll the words back when no photo
      // was filed; otherwise settle the submission, because the update now exists with some of its photos.
      try {
        if ((files ?? []).length > 0) {
          const drive = getDriveClient();
          // The folder name IS the sub_folder below, and record_attachment requires them to agree: an adoption-update
          // photo is allowed by resident.adoption_news only when p_sub_folder equals the update’s own YYYYMMDD (0365).
          const subFolder = dateToYyyymmdd(receivedOn);
          const target = await ensureResidentAdoptionUpdateFolder(
            drive,
            resident,
            subFolder,
          );
          if (target.isNewResidentFolder) {
            const { error: folderError } = await supabase
              .from("residents")
              .update({ drive_folder_id: target.residentFolderId })
              .eq("id", resident.id);
            if (folderError) throw folderError;
          }
          for (const file of files ?? []) {
            // Where the file really is, asked of Drive. The staging month was chosen at upload from another moment, so
            // recomputing it from uploaded_at can name a folder the file is not in (CR-51). The medical inbox does the same.
            const here = (await drive.getFile(
              file.drive_file_id,
              "parents",
            )) as { parents?: string[] };
            const stagingId = here.parents?.join(",") || undefined;
            // The visitor may send a video. record_attachment files it as a photo unless told otherwise (#phorg t8).
            const isVideo = file.mime_type.startsWith("video/");
            const fileName = uploadFileName({
              type: isVideo ? "Adoption video" : "Adoption photo",
              originalName: file.file_name,
              date: receivedOn,
            });
            await drive.moveFile({
              fileId: file.drive_file_id,
              addParents: target.uploadFolderId,
              removeParents: stagingId,
              name: fileName,
            });
            const { data: rec, error: recordError } = await supabase.rpc(
              "record_attachment",
              {
                p_owner_type: "resident",
                p_owner_id: resident.id,
                p_drive_file_id: file.drive_file_id,
                p_file_name: fileName,
                p_sub_folder: subFolder,
                p_date_taken: receivedOn,
                p_adoption_update_id: update.id,
                p_media_kind: isVideo ? "video" : "photo",
              },
            );
            const row = (rec as { attachment: { id: string } }[] | null)?.[0];
            if (recordError || !row) {
              try {
                // Put it back where it was staged, so a refused record leaves the file findable and the row unlinked.
                await drive.moveFile({
                  fileId: file.drive_file_id,
                  addParents: stagingId ?? target.uploadFolderId,
                  removeParents: stagingId ? target.uploadFolderId : undefined,
                });
              } catch {
                // Best effort, as the upload centre does it.
              }
              if (recordError) throw recordError;
              return { ok: false, error: t.uploads.errors.couldNotRecordFile };
            }
            const { error: linkError } = await supabase
              .from("adoption_update_submission_files")
              .update({
                attachment_id: row.attachment.id,
                attached_at: new Date().toISOString(),
              })
              .eq("id", file.id);
            if (linkError) throw linkError;
            attachmentIds.push(row.attachment.id);
          }

          // His spec is that this one review IS the approval step: "That would also constitute the approval step for
          // publishing." For the WORDS that is one column, set above. For the PHOTOS the database insists on a second
          // write, whoever files them: 0346 removed approve-on-save for every website photo, so record_attachment can
          // only ever leave approved_at null. The same press therefore approves them -- which needs photos.approve, the
          // activity the approval queue's own action asks, and which is what the page drew the tick box on.
          // A login without it attaches the news and its photos wait in /photos/approve, and the page says so.
          if (
            publishing &&
            attachmentIds.length > 0 &&
            can(perms, "photos.approve")
          ) {
            const { error: approveError } = await supabase
              .from("attachments")
              .update({ approved_at: new Date().toISOString() })
              .in("id", attachmentIds)
              .eq("owner_type", "resident")
              .is("approved_at", null);
            if (approveError) throw approveError;
          }
        }
      } catch (err) {
        if (attachmentIds.length === 0) {
          const { error: undoError } = await supabase
            .from("adoption_updates")
            .delete()
            .eq("id", update.id);
          if (undoError)
            console.warn(
              `website-updates: could not undo update ${update.id}: ${undoError.message}`,
            );
        } else {
          const { error: settleFail } = await supabase
            .from("adoption_update_submissions")
            .update({
              state: "attached",
              adoption_update_id: update.id,
              reviewed_at: new Date().toISOString(),
            })
            .eq("id", submissionId);
          if (settleFail)
            console.warn(
              `website-updates: could not settle ${submissionId}: ${settleFail.message}`,
            );
        }
        throw err;
      }

      // Last, so a failure anywhere above leaves the submission still waiting rather than silently settled.
      const { data: settled, error: settleError } = await supabase
        .from("adoption_update_submissions")
        .update({
          state: "attached",
          adoption_update_id: update.id,
          reviewed_by: (await supabase.auth.getUser()).data.user?.id ?? null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submissionId)
        .select("id")
        .returns<{ id: string }[]>();
      if (settleError) throw settleError;
      if (!settled?.length) return { ok: false, error: e.notFound };

      revalidateAll(input.residentId);
      return { ok: true, updateId: update.id };
    },
  );
}

/** Sets a submission aside. It writes nothing to any animal's record; the row stays, so what was sent is not lost. */
export async function declineWebsiteUpdate(
  submissionId: string,
  requestId: string,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.websiteUpdate.inbox.errors;
  const supabase = await createClient();
  return runWriteAction(
    "websiteUpdates.decline",
    {
      somethingWentWrong: t.common.somethingWentWrong,
      saveUnknown: t.common.saveUnknown,
      reloadToSave: t.common.reloadToSave,
    },
    { id: requestId, action: "websiteUpdates.decline", db: supabase },
    async () => {
      if (!can(await loadPermissions(), "resident.adoption_news", "edit"))
        return { ok: false, error: e.notAuthorized };
      const { data, error } = await supabase
        .from("adoption_update_submissions")
        .update({
          state: "declined",
          reviewed_by: (await supabase.auth.getUser()).data.user?.id ?? null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submissionId)
        .in("state", ["new", "quarantined"])
        .select("id")
        .returns<{ id: string }[]>();
      if (error) throw error;
      if (!data?.length) return { ok: false, error: e.notFound };
      revalidatePath("/website-updates");
      return { ok: true };
    },
  );
}
