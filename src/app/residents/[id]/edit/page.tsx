import { requireFullResident } from "@/lib/residents/who-and-where";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { noteShownFiles } from "@/lib/photos/check-once";
import { canTagNote } from "@/lib/note-tags/can";
import { loadNoteTags, noteKey } from "@/lib/note-tags/load";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { placeName } from "@/lib/enclosures/names";
import { estimatedAgeNow } from "@/lib/format";
import { loadEnclosureOptions } from "@/lib/enclosures/options";
import type { PhotoRow } from "@/components/PhotoGallery";
import { RESIDENT_PHOTO_SELECT } from "@/lib/adoption-updates/options";
import { ResidentWebsitePanel } from "./ResidentWebsitePanel";
import {
  EditResidentForm,
  type EditableResident,
  type HousingState,
} from "./EditResidentForm";
import { dbErrorText } from "@/lib/db-error-text";

export default async function EditResidentPage(
  props: PageProps<"/residents/[id]/edit">,
) {
  await requireFullResident();
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const [
    residentResult,
    photosResult,
    perms,
    statusResult,
    stateResult,
    options,
  ] = await Promise.all([
    supabase
      .from("residents")
      .select(
        "id, name, resident_code, thai_name, other_names, species, breed, labels, sex, size, estimated_age_years, age_estimated_on, bio, temperament_notes, past_story_notes, behaviour_notes, hook_line, ideal_home, profile_photo_drive_file_id, ready_for_adoption, is_public_visible, colour, is_desexed, good_with_dogs, good_with_cats, good_with_children, energy_level, blood_test_interval_months, microchip_number, microchip_implanted_on",
      )
      .eq("id", id)
      .limit(1)
      .returns<EditableResident[]>(),
    supabase
      .from("attachments")
      .select(RESIDENT_PHOTO_SELECT)
      .eq("owner_type", "resident")
      .eq("owner_id", id)
      .order("uploaded_at", { ascending: true })
      .returns<PhotoRow[]>(),
    loadPermissions(),
    supabase
      .from("resident_list_view")
      .select("enclosure_id, enclosure_name, labels, zone_name")
      .eq("resident_id", id)
      .limit(1)
      .returns<
        {
          enclosure_id: string | null;
          enclosure_name: string | null;

          labels: Labels;
          zone_name: string | null;
        }[]
      >(),
    supabase
      .from("resident_current_state")
      .select("current_status, is_deceased")
      .eq("resident_id", id)
      .limit(1)
      .returns<{ current_status: string | null; is_deceased: boolean }[]>(),
    loadEnclosureOptions(supabase),
  ]);

  // A query error (e.g. a migration not yet applied) must not look like a
  // missing resident — surface it instead of a 404.
  if (residentResult.error) throw new Error(residentResult.error.message);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();
  // Check once (#phstd t9): the profile photo and the photo picker's rows; public ones are taken out with one ask.
  await noteShownFiles(supabase, [resident.profile_photo_drive_file_id, ...(photosResult.data ?? []).map((p) => p.drive_file_id)]);

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
  const canEdit = can(perms, "resident.record");
  const [{ data: textRow }, { data: waiting }, { data: byAppeal }] = await Promise.all([
    supabase.from("residents").select("text_approval").eq("id", id).maybeSingle<{ text_approval: string | null }>(),
    supabase
      .from("attachments")
      .select("id")
      .eq("owner_type", "resident")
      .eq("owner_id", id)
      .is("approved_at", null)
      .is("private_only_at", null)
      .returns<{ id: string }[]>(),
    // A running fundraiser lists a resident without the tick, and its approvals are still needed (#pgfx2 t5).
    supabase.rpc("resident_listed_by_appeal", { p_resident_id: id }),
  ]);
  const listedByAppeal = byAppeal === true;
  const websitePanel = (
    <ResidentWebsitePanel
      residentId={resident.id}
      listed={resident.is_public_visible || listedByAppeal}
      waitingPhotoIds={(waiting ?? []).map((r) => r.id)}
      textState={textRow?.text_approval ?? null}
      canApprovePhotos={can(perms, "photos.approve")}
      canApproveText={can(perms, "text.approve")}
    />
  );
  const noteTagMap = canEdit ? await loadNoteTags(supabase, resident.id) : new Map();
  const status = statusResult.data?.[0];
  const currentStatus = stateResult.data?.[0]?.current_status ?? null;
  const housing: HousingState = {
    enclosureId: status?.enclosure_id ?? null,
    enclosureName: placeName(locale, status?.enclosure_name, labelIn(status?.labels, "enclosure_name", "th")) || null,
    zoneName: placeName(locale, status?.zone_name, labelIn(status?.labels, "zone_name", "th")) || null,
    isDeceased: stateResult.data?.[0]?.is_deceased ?? false,
    isHospitalised: currentStatus === "Hospitalised",
    isWithCarer: currentStatus === "Fostered" || currentStatus === "Adopted",
  };

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${id}`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.residents.edit.pageTitle(displayName)}{" "}
          <span className="text-lg font-normal text-muted">
            ({resident.resident_code})
          </span>
        </h1>
        <p className="text-sm text-muted">
          {t.residents.edit.pageSubtitle}
        </p>
      </div>

      {photosResult.error && (
        <p className="text-sm text-danger">
          {t.residents.edit.couldntLoadPhotos}: {await dbErrorText("residents.id.edit", photosResult.error)}
        </p>
      )}

      {options.error && (
        <p className="text-sm text-danger">
          {t.residents.new.couldntLoadEnclosures}: {options.error}
        </p>
      )}

      {/* Without the form there is no tick to show the box by, so it follows what is saved. */}
      {!canEdit && !housing.isDeceased && (resident.ready_for_adoption || listedByAppeal) && websitePanel}
      {canEdit ? (
        <EditResidentForm
          resident={resident}
          websitePanel={websitePanel}
          listedByAppeal={listedByAppeal}
          canMove={can(perms, "placement.move")}
          photos={photosResult.data ?? []}
          housing={housing}
          canReturnFromHospital={can(perms, "placement.hospital")}
          canReturnFromCarer={can(perms, "placement.rehome")}
          canTagNotes={can(perms, "resident.record")}
          canTagMoveNotes={canTagNote(perms, ["placement.move"])}
          noteTags={{
            temperament_notes: noteTagMap.get(noteKey("residents", "temperament_notes", resident.id)) ?? [],
            past_story_notes: noteTagMap.get(noteKey("residents", "past_story_notes", resident.id)) ?? [],
            behaviour_notes: noteTagMap.get(noteKey("residents", "behaviour_notes", resident.id)) ?? [],
          }}
          zones={options.zones}
          enclosures={options.enclosures}
          ageNow={estimatedAgeNow(
            resident.estimated_age_years,
            resident.age_estimated_on,
          )}
        />
      ) : (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          {t.residents.edit.notAuthorized}
        </p>
      )}
    </main>
  );
}
