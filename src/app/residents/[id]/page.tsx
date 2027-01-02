import { notFound, redirect } from "next/navigation";
import { labelIn, type Labels, labelOr } from "@/lib/i18n/labels";
import { createClient } from "@/lib/supabase/server";
import { noteShownFiles } from "@/lib/photos/check-once";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { contactRelation } from "@/lib/contacts/visibility";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { loadResidentCard } from "@/lib/residents/card";
import { residentsListHref } from "@/lib/residents/list-view";
import { getShareOrigin, getTagOrigin } from "@/lib/tags/origin";
import { loadTranslations } from "@/lib/translations/queries";
import { placeName } from "@/lib/enclosures/names";
import { SECTION_READS } from "@/lib/residents/section-reads";
import { canOpenMedicalTimeline } from "@/lib/timeline/medical";
import { canOpenPlacementTimeline } from "@/lib/timeline/placement";
import { getT } from "@/lib/i18n/get-t";
import { loadMentions, loadNoteTags, loadSourceLabels, noteKey } from "@/lib/note-tags/load";
import { MentionedIn } from "./MentionedIn";
import { todayIso } from "@/lib/format";
import { bloodStatus, type BloodStatusTest } from "@/lib/medical/blood-status";
import { canBrowseMemes, loadResidentMemes } from "@/lib/memes/queries";
import { canBrowseReels, loadResidentReels } from "@/lib/reels/queries";
import type { AppealStatus } from "@/lib/appeals/state";
import { localLabel } from "@/lib/translations/labels";
import {
  ResidentHub,
  type BloodTestRow,
  type MissingImmunizationRow,
  type DietRow,
  type PrescriptionRow,
  type ProcedureRow,
  type Resident,
  type ResidentStatus,
  type ScheduledVisitRow,
  type WeightRow,
} from "./ResidentHub";

/** What a read that was skipped hands back: the same shape as a query that found nothing. */
const SKIPPED = { data: null, error: null, count: null } as const;

/** Runs `query` only when `show`: a builder that is never awaited never reaches the database. */
function when<T>(show: boolean, query: PromiseLike<T>): PromiseLike<T | typeof SKIPPED> {
  return show ? query : Promise.resolve(SKIPPED);
}

export default async function ResidentPage(
  props: PageProps<"/residents/[id]">,
) {
  const { id } = await props.params;
  const { archive: archiveFlag, list: listParam, tags: tagsFlag, invite: inviteFlag } = await props.searchParams;
  const supabase = await createClient();

  // The same guard as the record's own pages: a role that holds no read of the record gets the
  // no-access page, not whatever RLS leaves of it.
  await requireFullResident();

  // Which parts of the record this login may read (section-reads.ts, the map the section pages use). A part it
  // cannot read is not drawn and not queried: the database would return no rows, and a tile saying "0 · none"
  // would be false, not hidden.
  const perms = await loadPermissions();
  const show = Object.fromEntries(
    Object.entries(SECTION_READS).map(([section, activity]) => [section, can(perms, activity, "read")]),
  ) as Record<keyof typeof SECTION_READS, boolean>;

  // One clock for the queries and the cards: a current prescription or diet has no end date, or one not yet past.
  const now = new Date();
  const current = `end_date.is.null,end_date.gte.${todayIso(now)}`;

  const [
    residentResult,
    listViewResult,
    currentStateResult,
    currentPlacementResult,
    placementCountResult,
    immunizationCountResult,
    missingMandatoryResult,
    scheduledVisitsResult,
    visitCountResult,
    prescriptionsResult,
    dietsResult,
    weightResult,
    proceduresResult,
    bloodTestsResult,
    attachmentsCountResult,
    adoptionUpdatesResult,
    adoptCountResult,
  ] = await Promise.all([
    supabase
      .from("residents")
      .select(
        "id, name, resident_code, thai_name, other_names, species, breed, labels, sex, size, estimated_age_years, age_estimated_on, intake_date, bio, temperament_notes, past_story_notes, behaviour_notes, hook_line, ideal_home, profile_photo_drive_file_id, ready_for_adoption, is_public_visible, drive_folder_id, deceased_summary_drive_file_id, deceased_index_drive_file_id, deceased_archived_at, colour, is_desexed, good_with_dogs, good_with_cats, good_with_children, energy_level, blood_test_interval_months, microchip_number, microchip_implanted_on",
      )
      .eq("id", id)
      .limit(1)
      .returns<Resident[]>(),
    supabase
      .from("resident_list_view")
      .select(
        "current_status, enclosure_id, enclosure_name, labels, zone_id, zone_name, zone_internal, zone_colour",
      )
      .eq("resident_id", id)
      .limit(1)
      .returns<ResidentStatus[]>(),
    supabase
      .from("resident_current_state")
      .select(
        "current_status, current_carer_id, active_hospital_previous_enclosure, is_deceased, date_of_death",
      )
      .eq("resident_id", id)
      .limit(1)
      .returns<
        {
          current_status: string | null;
          current_carer_id: string | null;
          active_hospital_previous_enclosure: string | null;
          is_deceased: boolean;
          date_of_death: string | null;
        }[]
      >(),
    supabase
      .from("placement_history")
      .select("start_date, cause_of_death")
      .eq("resident_id", id)
      .is("end_date", null)
      .limit(1)
      .returns<{ start_date: string; cause_of_death: string | null }[]>(),
    supabase
      .from("placement_history")
      .select("id", { count: "exact", head: true })
      .eq("resident_id", id),
    // #pgown t4: each card reads what it shows (a count, the latest, or the current ones), not the whole history.
    when(show.immunizations, supabase
      .from("immunization_records")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .eq("resident_id", id)),
    when(show.immunizations, supabase
      .from("immunization_compliance")
      .select("immunization_type_id, immunization_type_name")
      .eq("resident_id", id)
      .returns<MissingImmunizationRow[]>()),
    when(show["clinic-visits"], supabase
      .from("clinic_visits")
      .select("appointment_date, status")
      .is("archived_at", null)
      .eq("resident_id", id)
      .eq("status", "scheduled")
      .order("appointment_date", { ascending: true })
      .returns<ScheduledVisitRow[]>()),
    when(show["clinic-visits"], supabase
      .from("clinic_visits")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .eq("resident_id", id)
      .neq("status", "cancelled")),
    when(show.prescriptions, supabase
      .from("prescriptions")
      .select("id, start_date, end_date, medication:picker_medications(name, labels)")
      .is("archived_at", null)
      .eq("resident_id", id)
      .or(current)
      .order("start_date", { ascending: false })
      .returns<PrescriptionRow[]>()),
    when(show.diet, supabase
      .from("resident_diets")
      .select("id, start_date, end_date, diet_types:diets(name, labels)")
      .eq("resident_id", id)
      .or(current)
      .order("start_date", { ascending: false })
      .returns<DietRow[]>()),
    when(show.weight, supabase
      .from("weight")
      .select("id, date, weight_kg")
      .is("archived_at", null)
      .eq("resident_id", id)
      .order("date", { ascending: false })
      .limit(2)
      .returns<WeightRow[]>()),
    when(show.procedures, supabase
      .from("procedures")
      .select("id, date, procedure_types(name, labels)", { count: "exact" })
      .eq("resident_id", id)
      .is("archived_at", null)
      .order("date", { ascending: false })
      .limit(1)
      .returns<ProcedureRow[]>()),
    when(show["blood-tests"], supabase
      .from("blood_tests")
      // Every test with its type and values, for the card's one chip (#btcrd): the same query, no second round trip.
      .select("id, date, blood_test_types(name), blood_test_values(value, qualifier, range_low, range_high)", { count: "exact" })
      .eq("resident_id", id)
      .order("date", { ascending: false })
      .returns<(BloodTestRow & {
        blood_test_types: { name: string } | null;
        blood_test_values: BloodStatusTest["values"] | null;
      })[]>()),
    supabase
      .from("attachments")
      .select("id", { count: "exact", head: true })
      .eq("owner_type", "resident")
      .eq("owner_id", id),
    // Newest first; the card shows how many and the latest (0097).
    supabase
      .from("adoption_updates")
      .select("id, received_on, channel", { count: "exact" })
      .eq("resident_id", id)
      .order("received_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<{ id: string; received_on: string; channel: string | null }[]>(),
    supabase
      .from("placement_history")
      .select("id", { count: "exact", head: true })
      .eq("resident_id", id)
      .eq("placement_type", "Adopt"),
  ]);

  // A query error (e.g. a migration not yet applied) must not look like a
  // missing resident — surface it instead of a 404.
  if (residentResult.error) throw new Error(residentResult.error.message);
  const resident = residentResult.data?.[0];
  if (!resident) {
    // A doctor sees only the residents their clinics treat (0108): the card, not a 404, for the rest.
    if (await loadResidentCard(supabase, id)) redirect(`/r/${id}`);
    notFound();
  }

  const currentState = currentStateResult.data?.[0];
  const carerId = currentState?.current_carer_id ?? null;
  // previous_enclosure_id is set on every ChangeEnclosure too; only read it
  // as "where they'll return to" while the resident is actually in hospital.
  const previousEnclosureId =
    currentState?.current_status === "Hospitalised"
      ? currentState.active_hospital_previous_enclosure
      : null;
  const [carerResult, previousEnclosureResult, translations, shareOrigin] = await Promise.all([
    carerId
      ? supabase
          .from(contactRelation(perms))
          .select("name")
          .eq("id", carerId)
          .limit(1)
          .returns<{ name: string }[]>()
      : null,
    previousEnclosureId
      ? supabase
          .from("enclosures")
          .select("name, labels")
          .eq("id", previousEnclosureId)
          .limit(1)
          .returns<{ name: string; labels: Labels }[]>()
      : null,
    // The other-language versions of the public profile fields (0056).
    loadTranslations(supabase, "residents", [id], /* #intpl: the editor panel shows Thai until it can choose a language */ "th"),
    getTagOrigin(),
    getShareOrigin(),
  ]);

  // The hub prints `.name`, so labels arrive in the reader's language (0166).
  const { locale, t } = await getT();
  const local = <T extends { name: string; labels?: Labels }>(x: T | null) =>
    x && { ...x, name: labelOr(x.labels, "name", locale, x.name) };
  // immunization_compliance carries no Thai (0166 kept that private view narrow): the
  // picker view has it, by id.
  const missing = missingMandatoryResult.data ?? [];
  const missingTh =
    locale === "th" && missing.length > 0
      ? (
          await supabase
            .from("picker_immunization_types")
            .select("id, labels")
            .in("id", missing.map((m) => m.immunization_type_id))
            .returns<{ id: string; labels: Labels }[]>()
        ).data ?? []
      : [];

  // Sponsorship drives (0210): only a login that may run them reads the table (RLS says the same).
  // A failed read shows no card rather than failing the record.
  let appealsSummary: { count: number; latestId: string | null; latestStatus: AppealStatus | null } | null = null;
  if (can(perms, "appeal.run")) {
    const { data, count, error } = await supabase
      .from("appeals")
      .select("id, status", { count: "exact" })
      .eq("resident_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<{ id: string; status: AppealStatus }[]>();
    if (error) console.error("resident hub: appeals read failed", error);
    else appealsSummary = { count: count ?? data.length, latestId: data[0]?.id ?? null, latestStatus: data[0]?.status ?? null };
  }

  // The memes featuring this resident (0223): only for a login holding social.library at Read. Many roles can open
  // this page and must not learn a meme exists here, so the gate is pinned on this list as it is on the library
  // (docs/decisions/2026-10-18-meme-library-app.md). null = no list drawn at all.
  // Hashtag links (resident_note_tags): the names tagged in this resident's own notes, and the notes on other
  // residents that tag this one. The page states the activity it needs (resident.record at read); the link policies
  // ask the same plus the note's own read activity, so the database stays the real protection. A login without it gets none.
  const canReadTags = can(perms, "resident.record", "read");
  const noTags: Awaited<ReturnType<typeof loadNoteTags>> = new Map();
  const [noteTagMap, mentions] = canReadTags
    ? await Promise.all([
        loadNoteTags(supabase, id),
        loadSourceLabels(supabase).then((labels) => loadMentions(supabase, id, labels)),
      ])
    : [noTags, []];
  const ownNoteTags = Object.fromEntries(
    ["behaviour_notes", "temperament_notes", "past_story_notes"].map((c) => [c, noteTagMap.get(noteKey("residents", c, id)) ?? []]),
  );

  // The link to the origin's story (#ostry t3): drawn only when this resident has an origin WITH a story (notes or media),
  // and only for a login the origin page itself lets in (reference.origins at read, what /admin/origins/[id] asks).
  let originStory: { id: string; name: string } | null = null;
  if (can(perms, 'reference.origins', 'read')) {
    const { data: link } = await supabase.from('residents').select('group_origin_id').eq('id', id).maybeSingle<{ group_origin_id: string | null }>();
    const oid = link?.group_origin_id;
    if (oid) {
      const [{ data: o }, { count: mediaCount }] = await Promise.all([
        supabase.from('group_origins').select('id, name, notes').eq('id', oid).maybeSingle<{ id: string; name: string; notes: string | null }>(),
        supabase.from('attachments').select('id', { count: 'exact', head: true }).eq('owner_type', 'group_origin').eq('owner_id', oid),
      ]);
      if (o && ((o.notes ?? '').trim() !== '' || (mediaCount ?? 0) > 0)) originStory = { id: o.id, name: o.name };
    }
  }

  const memes = canBrowseMemes(perms) ? await loadResidentMemes(supabase, id, 6) : null;
  // Check once (#phstd t9): the header photo and the memes strip were read by this login; public ones are taken out with one ask.
  await noteShownFiles(supabase, [resident.profile_photo_drive_file_id, ...(memes?.items ?? []).map((m) => m.drive_file_id)]);
  // The reels featuring this resident (0322): the activity the reel_residents policy asks, social.library at Read.
  const reels = canBrowseReels(perms) ? await loadResidentReels(supabase, id, 6) : null;

  const inviteNotice = inviteFlag === "no_email" ? t.residents.rehome.invite.noEmail : inviteFlag === "failed" ? t.residents.rehome.invite.failed : null;
  return (
    <>
    {inviteNotice && <p role="status" className="mx-auto max-w-2xl p-3 text-sm text-foreground">{inviteNotice}</p>}
    <ResidentHub
      originStory={originStory}
      backHref={residentsListHref(listParam)}
      resident={resident}
      status={listViewResult.data?.[0] ?? null}
      isDeceased={currentState?.is_deceased ?? false}
      dateOfDeath={currentState?.date_of_death ?? null}
      causeOfDeath={currentPlacementResult.data?.[0]?.cause_of_death ?? null}
      archive={{
        archivedAt: resident.deceased_archived_at,
        summaryDriveFileId: resident.deceased_summary_drive_file_id,
        indexDriveFileId: resident.deceased_index_drive_file_id,
        driveFolderId: resident.drive_folder_id,
        // Set by the after-death edit when Drive could not be refreshed.
        notRefreshed: archiveFlag === "stale",
        photoMissing: archiveFlag === "nophoto",
      }}
      showTile={show}
      showTimeline={canOpenMedicalTimeline(perms) || canOpenPlacementTimeline(perms)}
      medicalEdit={{
        diet: can(perms, "medical.diet", "edit"),
        immunizations: can(perms, "medical.immunizations", "edit"),
        visits: can(perms, "medical.visits", "edit"),
        prescriptions: can(perms, "medical.prescriptions", "edit"),
        weight: can(perms, "medical.weight", "edit"),
        procedures: can(perms, "medical.procedures", "edit"),
      }}
      canEditResident={can(perms, "resident.record")}
      perms={perms}
      canRecordDeath={can(perms, "placement.death")}
      canUndoDeath={can(perms, "placement.death_withdraw")}
      canManageTranslations={can(perms, "translations.manage")}
      canSetMicrochip={can(perms, "resident.microchip")}
      translations={Array.from(translations.values())}
      carerName={carerResult?.data?.[0]?.name ?? null}
      hospitalPreviousEnclosureName={
        previousEnclosureResult?.data?.[0]
          ? placeName(locale, previousEnclosureResult.data[0].name, labelIn(previousEnclosureResult.data[0].labels, "name", locale))
          : null
      }
      placementHistoryCount={placementCountResult.count ?? 0}
      immunizationRecordCount={immunizationCountResult.count ?? 0}
      missingMandatoryImmunizations={missing.map((m) => ({
        ...m,
        immunization_type_name: localLabel(
          locale,
          m.immunization_type_name,
          labelIn(missingTh.find((x) => x.id === m.immunization_type_id)?.labels, "name", locale),
        ),
      }))}
      scheduledVisits={scheduledVisitsResult.data ?? []}
      visitCount={visitCountResult.count ?? 0}
      prescriptions={(prescriptionsResult.data ?? []).map((p) => ({ ...p, medication: local(p.medication) }))}
      diets={(dietsResult.data ?? []).map((d) => ({ ...d, diet_types: local(d.diet_types) }))}
      weightEntries={weightResult.data ?? []}
      procedures={{
        count: proceduresResult.count ?? 0,
        latest: (proceduresResult.data ?? []).map((p) => ({ ...p, procedure_types: local(p.procedure_types) }))[0] ?? null,
      }}
      bloodTests={{
        count: bloodTestsResult.count ?? 0,
        latest: bloodTestsResult.data?.[0] ? { id: bloodTestsResult.data[0].id, date: bloodTestsResult.data[0].date } : null,
        status: show["blood-tests"]
          ? bloodStatus(
              (bloodTestsResult.data ?? []).map((b) => ({
                date: b.date,
                typeName: b.blood_test_types?.name ?? null,
                values: b.blood_test_values ?? [],
              })),
              residentResult.data?.[0]?.blood_test_interval_months ?? 12,
              todayIso(now),
              { deceased: currentState?.is_deceased ?? false, adopted: listViewResult.data?.[0]?.current_status === "Adopted" },
            )
          : null,
      }}
      photoCount={attachmentsCountResult.count ?? 0}
      appeals={appealsSummary}
      memes={
        memes && {
          total: memes.total,
          shown: memes.items.map((m) => ({ id: m.id, drive_file_id: m.drive_file_id, title: m.title, platforms: m.platforms })),
        }
      }
      reels={
        reels && {
          total: reels.total,
          shown: reels.items.map((r) => ({ id: r.id, description: r.description, date_taken: r.date_taken, platforms: r.platforms })),
        }
      }
      adoptionUpdates={{
        count: adoptionUpdatesResult.count ?? 0,
        latest: adoptionUpdatesResult.data?.[0] ?? null,
        everAdopted: (adoptCountResult.count ?? 0) > 0,
        canAdd:
          can(perms, "resident.adoption_news") && (adoptCountResult.count ?? 0) > 0,
      }}
      noteTags={ownNoteTags}
      mentionedIn={<MentionedIn mentions={mentions} />}
      now={now.toISOString()}
      shareOrigin={shareOrigin}
    />
    </>
  );
}
