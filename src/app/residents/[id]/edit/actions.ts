"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runWriteAction, type ActionRefusal, type ActionResult } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { RESIDENT_SIZES, type ResidentSize } from "@/lib/i18n/enum-labels";
import {
  HOOK_LINE_MAX,
  IDEAL_HOME_MAX,
  readAdoptionCopy,
  readAdoptionProfile,
  readThaiBreedColour,
} from "@/lib/residents/adoption-profile";
import { isDuplicateChipError, readMicrochip } from "@/lib/residents/microchip";
import { parseBloodTestInterval } from "@/lib/residents/blood-test-interval";
import { estimatedAgeNow, todayIso } from "@/lib/format";
import { moveResidentToEnclosure } from "@/lib/placements/move";
import { refreshDeceasedArchiveIfNeeded } from "@/lib/archive/refresh-deceased-archive";
import { setResidentProfilePhoto } from "@/lib/residents/profile-photo";
import { noteTagFailure, syncNoteTags, syncNoteTagsOrMessage } from "@/lib/note-tags/sync";
import { type Labels, readCurrentLabels } from "@/lib/i18n/labels";
import { dbErrorText } from "@/lib/db-error-text";

export type EditResidentState = ActionRefusal | undefined;

/** The three resident notes that take a #tag: form field, column. */
const TAGGED_NOTES = [
  ["temperamentNotes", "temperament_notes"],
  ["pastStoryNotes", "past_story_notes"],
  ["behaviourNotes", "behaviour_notes"],
] as const;

/** Writes (and removes) the resident-note links in the same save as the notes. Null when fine, else words. */
async function syncResidentNoteTags(
  supabase: Awaited<ReturnType<typeof createClient>>,
  t: Awaited<ReturnType<typeof getT>>["t"],
  residentId: string,
  formData: FormData,
): Promise<string | null> {
  for (const [field, column] of TAGGED_NOTES) {
    const failed = noteTagFailure(
      await syncNoteTags(supabase, { table: "residents", column, rowId: residentId, residentId }, formData, field, str(formData, field)),
      t.residents.tags,
    );
    if (failed) return failed;
  }
  return null;
}

function str(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Updates a resident's identity/bio fields and (optionally) profile photo.
 * If the form's housing section picked a different enclosure, a
 * ChangeEnclosure placement is recorded afterwards through the same helper
 * the hub's move page uses — residents.* never stores housing itself.
 * Bound to the resident id from the edit page.
 */
export async function updateResident(
  residentId: string,
  _state: EditResidentState,
  formData: FormData,
): Promise<EditResidentState> {
  const { t } = await getT();
  const supabase = await createClient();
  // PI FAILOVER (D): the success path REDIRECTS, and a redirect throws, which would leave the claim open and
  // make a replay read "we cannot tell". So the body returns where to go, the result is stored, and the
  // redirect happens after runWriteAction() has finished the claim. NOT ONE TRANSACTION: the resident
  // update, the profile photo and the housing move are separate writes (see the file's own comment on the
  // move); a failure between them leaves the claim open and a retry reads "we cannot tell" rather than
  // writing the earlier parts again.
  const done = await runWriteAction<{ redirectTo: string }>("residents.updateResident", { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave }, { id: writeRequestIdFrom(formData), action: "residents.updateResident", db: supabase }, async () => {
    // RLS would silently match zero rows for a volunteer/doctor rather than
    // error, so check the activity up front and give a real message.
    if (!can(await loadPermissions(), "resident.record")) {
      return { ok: false, error: t.residents.edit.notAuthorized };
    }

    // A deceased resident's record is closed except for the bio and photos
    // (0026, 0052): the form only shows those sections, and this writes only
    // those columns — anything else would trip the lock.
    const { data: state } = await supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", residentId)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>();
    if (state?.[0]?.is_deceased) {
      return updateDeceasedResident(supabase, t, residentId, formData);
    }

    const name = str(formData, "name");
    if (!name) return { ok: false, error: t.residents.edit.errors.nameRequired };

    const estimatedAgeYearsRaw = str(formData, "estimatedAgeYears");
    const estimatedAgeYears =
      estimatedAgeYearsRaw !== null ? Number(estimatedAgeYearsRaw) : null;
    if (estimatedAgeYears !== null && Number.isNaN(estimatedAgeYears)) {
      return { ok: false, error: t.residents.edit.errors.ageMustBeNumber };
    }

    const [{ data: currentRows }, { data: placementRows }] = await Promise.all([
      supabase
        .from("residents")
        .select("estimated_age_years, age_estimated_on, profile_photo_drive_file_id")
        .eq("id", residentId)
        .limit(1)
        .returns<
          {
            estimated_age_years: number | null;
            age_estimated_on: string | null;
            profile_photo_drive_file_id: string | null;
          }[]
        >(),
      supabase
        .from("placement_history")
        .select("enclosure_id")
        .eq("resident_id", residentId)
        .is("end_date", null)
        .limit(1)
        .returns<{ enclosure_id: string | null }[]>(),
    ]);
    const current = currentRows?.[0];
    if (!current) return { ok: false, error: t.residents.edit.errors.notFound };
    const currentEnclosureId = placementRows?.[0]?.enclosure_id ?? null;

    // The form shows the age as it reads *today*. Only if that number was
    // changed do we store a new estimate anchored to today; otherwise the
    // stored estimate and its date are left alone so the resident doesn't get
    // younger every time someone fixes a typo elsewhere on the form.
    const ageNow = estimatedAgeNow(current.estimated_age_years, current.age_estimated_on);
    const ageChanged = estimatedAgeYears !== ageNow;
    const ageFields = ageChanged
      ? {
          estimated_age_years: estimatedAgeYears,
          age_estimated_on:
            estimatedAgeYears === null ? null : todayIso(),
        }
      : {};

    // Ready for adoption and public visibility are the same decision, as at
    // intake — there's no separate "public but not adoptable" state today.
    const readyForAdoption = formData.get("readyForAdoption") === "on";

    // Required on every save (0051), so a resident intaken before the size
    // field existed picks one up the first time their details are edited.
    const size = str(formData, "size");
    if (!size || !RESIDENT_SIZES.includes(size as ResidentSize)) {
      return { ok: false, error: t.residents.new.errors.sizeRequired };
    }

    const adoptionCopy = readAdoptionCopy(formData);
    if ("tooLong" in adoptionCopy) {
      return {
        ok: false,
        error:
          adoptionCopy.tooLong === "hookLine"
            ? t.residents.edit.errors.hookLineTooLong(HOOK_LINE_MAX)
            : t.residents.edit.errors.idealHomeTooLong(IDEAL_HOME_MAX),
      };
    }

    const bloodTestIntervalMonths = parseBloodTestInterval(
      str(formData, "bloodTestIntervalMonths"),
    );
    if (bloodTestIntervalMonths === null) {
      return { ok: false, error: t.residents.new.errors.bloodTestIntervalInvalid };
    }

    const chip = readMicrochip(formData);
    if ("invalid" in chip) {
      return { ok: false, error: t.residents.new.errors.microchipInvalid };
    }

    const labelRow = await readCurrentLabels(supabase.from("residents").select("labels").eq("id", residentId).maybeSingle<{ labels: Labels }>());
    if (labelRow.error) return { ok: false, error: await dbErrorText("residents.[id].edit", labelRow.error) };
    const currentLabels = labelRow.labels;
    const { data: updated, error } = await supabase
      .from("residents")
      // resident_code is system-assigned at intake and deliberately not here.
      .update({
        name,
        thai_name: str(formData, "thaiName"),
        other_names: str(formData, "otherNames"),
        species: str(formData, "species"),
        breed: str(formData, "breed"),
        sex: str(formData, "sex"),
        size,
        ...ageFields,
        bio: str(formData, "bio"),
        temperament_notes: str(formData, "temperamentNotes"),
        past_story_notes: str(formData, "pastStoryNotes"),
        behaviour_notes: str(formData, "behaviourNotes"),
        ready_for_adoption: readyForAdoption,
        is_public_visible: readyForAdoption,
        blood_test_interval_months: bloodTestIntervalMonths,
        ...readAdoptionProfile(formData),
        ...readThaiBreedColour(formData, currentLabels),
        ...adoptionCopy,
        ...chip,
      })
      .eq("id", residentId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) {
      return {
        ok: false,
        error: isDuplicateChipError(error) ? t.residents.new.errors.microchipDuplicate : await dbErrorText("residents.id.edit", error),
      };
    }
    if (!updated?.[0]) return { ok: false, error: t.residents.edit.errors.notFound };

    const tagFailure = await syncResidentNoteTags(supabase, t, residentId, formData);
    if (tagFailure) return { ok: false, error: tagFailure };

    // Profile photo goes through the one helper, so the Medical refusal and
    // the RPC's "file must belong to this resident" check (0013) stay in one place.
    const profilePhotoDriveFileId = str(formData, "profilePhotoDriveFileId");
    if (
      profilePhotoDriveFileId &&
      profilePhotoDriveFileId !== current.profile_photo_drive_file_id
    ) {
      const refused = await setResidentProfilePhoto(supabase, t, residentId, profilePhotoDriveFileId);
      if (refused) return { ok: false, error: refused.error };
    }

    // A blank enclosure means "leave housing alone" (the picker starts blank
    // when the resident is in a Lifecycle pseudo-enclosure); the current
    // enclosure re-submitted unchanged is the same thing. Runs after the
    // resident update, so an error here leaves those fields saved and only
    // the move to retry.
    const enclosureId = str(formData, "enclosureId");
    if (enclosureId && enclosureId !== currentEnclosureId) {
      const moved = await moveResidentToEnclosure(supabase, t, {
        residentId,
        enclosureId,
        moveDate: str(formData, "moveDate") ?? "",
        notes: str(formData, "moveNotes"),
      });
      if ("error" in moved) return { ok: false, error: moved.error };
      const moveTagFailure = await syncNoteTagsOrMessage(
        supabase,
        { table: "placement_history", column: "notes", rowId: moved.id, residentId },
        formData,
        "moveNotes",
        str(formData, "moveNotes"),
        t.residents.tags,
      );
      if (moveTagFailure) return { ok: false, error: moveTagFailure };
      revalidatePath(`/residents/${residentId}/housing`);
      revalidatePath("/enclosures", "layout");
    }

    revalidatePath("/residents");
    revalidatePath(`/residents/${residentId}`);
    revalidatePath(`/residents/${residentId}/photos`);
    // Name/visibility changes show up on the public adoption pages too.
    revalidatePath("/adopt");
    revalidatePath(`/adopt/${residentId}`);
    return { ok: true, redirectTo: `/residents/${residentId}` };
  });
  if (done.ok) redirect(done.redirectTo);
  return done;
}

/**
 * The after-death edit: bio group and profile photo only, then the Drive
 * archive (summary PDF + offline index, both of which show these) is
 * regenerated so it doesn't drift from the record.
 */
async function updateDeceasedResident(
  supabase: Awaited<ReturnType<typeof createClient>>,
  t: Awaited<ReturnType<typeof getT>>["t"],
  residentId: string,
  formData: FormData,
): Promise<ActionResult<{ redirectTo: string }>> {
  const { data: currentRows } = await supabase
    .from("residents")
    .select("profile_photo_drive_file_id")
    .eq("id", residentId)
    .limit(1)
    .returns<{ profile_photo_drive_file_id: string | null }[]>();
  const current = currentRows?.[0];
  if (!current) return { ok: false, error: t.residents.edit.errors.notFound };

  const { data: updated, error } = await supabase
    .from("residents")
    .update({
      bio: str(formData, "bio"),
      temperament_notes: str(formData, "temperamentNotes"),
      past_story_notes: str(formData, "pastStoryNotes"),
      behaviour_notes: str(formData, "behaviourNotes"),
    })
    .eq("id", residentId)
    .select("id")
    .returns<{ id: string }[]>();
  if (error) return { ok: false, error: await dbErrorText("residents.id.edit", error) };
  if (!updated?.[0]) return { ok: false, error: t.residents.edit.errors.notFound };

  const tagFailure = await syncResidentNoteTags(supabase, t, residentId, formData);
  if (tagFailure) return { ok: false, error: tagFailure };

  const profilePhotoDriveFileId = str(formData, "profilePhotoDriveFileId");
  if (profilePhotoDriveFileId && profilePhotoDriveFileId !== current.profile_photo_drive_file_id) {
    const refused = await setResidentProfilePhoto(supabase, t, residentId, profilePhotoDriveFileId);
    if (refused) return { ok: false, error: refused.error };
  }

  // The edit is saved and a Drive hiccup does not undo it, but it must not
  // pass silently: the hub opens with a warning and its Refresh archive
  // button (decisions 2026-10-01).
  const refresh = await refreshDeceasedArchiveIfNeeded(supabase, t, residentId);

  revalidatePath(`/residents/${residentId}`);
  revalidatePath(`/residents/${residentId}/photos`);
  const archiveFlag = refresh.error ? "?archive=stale" : refresh.photoMissing ? "?archive=nophoto" : "";
  return { ok: true, redirectTo: `/residents/${residentId}${archiveFlag}` };
}
