import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { noteShownFiles } from "@/lib/photos/check-once";
import { getT } from "@/lib/i18n/get-t";
import { contactNameEmbed } from "@/lib/contacts/visibility";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { sectionRead } from "@/lib/residents/section-reads";
import { loadNoteTags, noteKey } from "@/lib/note-tags/load";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { residentPhotoSelect } from "@/lib/adoption-updates/options";
import { type MedicalArchiveKind } from "@/lib/medical-archive/kinds";
import { ShowArchivedToggle } from "@/components/ShowArchivedToggle";
import { MicrochipLine } from "@/components/MicrochipForm";
import { SECTION_ICONS, type HubSection } from "@/components/hub-icons";
import { RecordList } from "./sections/shared";
import type { SectionContext } from "./sections/types";
import { renderHousingSection } from "./sections/housing";
import { renderPhotosSection } from "./sections/photos";
import { renderAdoptionUpdatesSection } from "./sections/adoption-updates";
import { renderImmunizationsSection } from "./sections/immunizations";
import { renderClinicVisitsSection } from "./sections/clinic-visits";
import { renderPrescriptionsSection } from "./sections/prescriptions";
import { renderDietSection } from "./sections/diet";
import { renderWeightSection } from "./sections/weight";
import { renderProceduresSection } from "./sections/procedures";
import { renderBloodTestsSection } from "./sections/blood-tests";

/** Each tab's renderer, in sections/. They share the context built below; the guard stays in this file. */
const RENDERERS: Record<string, (ctx: SectionContext) => Promise<React.ReactNode>> = {
  housing: renderHousingSection,
  photos: renderPhotosSection,
  "adoption-updates": renderAdoptionUpdatesSection,
  immunizations: renderImmunizationsSection,
  "clinic-visits": renderClinicVisitsSection,
  prescriptions: renderPrescriptionsSection,
  diet: renderDietSection,
  weight: renderWeightSection,
  procedures: renderProceduresSection,
  "blood-tests": renderBloodTestsSection,
};

export default async function ResidentSectionPage(
  props: PageProps<"/residents/[id]/[section]">,
) {
  const { id, section } = await props.params;
  const { t, locale } = await getT();
  const title = (
    t.residents.sections.titles as Record<string, string | undefined>
  )[section];
  if (!title) notFound();
  // The Medical records card opens the medical tabs and, read-only, housing, photos and adoption news.
  await requireFullResident(sectionRead(section), "read");
  const SectionIcon = SECTION_ICONS[section as HubSection];

  const supabase = await createClient();

  const [residentResult, residentStateResult, perms] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, thai_name, size, profile_photo_drive_file_id, microchip_number, microchip_implanted_on")
      .eq("id", id)
      .limit(1)
      .returns<
        {
          id: string;
          name: string;
          thai_name: string | null;
          size: string | null;
          profile_photo_drive_file_id: string | null;
          microchip_number: string | null;
          microchip_implanted_on: string | null;
        }[]
      >(),
    supabase
      .from("resident_current_state")
      .select("current_status, is_deceased")
      .eq("resident_id", id)
      .limit(1)
      .returns<{ current_status: string | null; is_deceased: boolean }[]>(),
    loadPermissions(),
  ]);

  const resident = residentResult.data?.[0];
  if (!resident) notFound();
  // Check once (#phstd t9): the header photo; a public one is left to the photo route's own (cached) answer.
  await noteShownFiles(supabase, [resident.profile_photo_drive_file_id]);

  // A deceased resident's record takes the same controls as a living one (#dclck t3); the database refuses only a date
  // after the death. Moves stay refused (placementActionsFor), and booking lists leave them out.
  const residentState = residentStateResult.data?.[0];
  const isDeceased = residentState?.is_deceased ?? false;

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  // Archive (0124): a second list of archived rows behind ?archived=1, as on
  // contacts. The live queries below already skip archived rows; this only
  // adds the way to see and restore them. Who gets the button is
  // medical.archive: admin, management and staff, never a doctor or
  // volunteer.
  const showArchived = (await props.searchParams).archived === "1";
  // A doctor or volunteer reads a carer or sender name through a narrow view (0126): the contacts scope says which.
  const photoSelect = residentPhotoSelect(perms);
  const contactEmbed = (withArchive = false) => contactNameEmbed(perms, withArchive);
  const canArchive = (kind: MedicalArchiveKind) => can(perms, "medical.archive");
  const archivedCount = async (
    table: "weight" | "prescriptions" | "clinic_visits" | "immunization_records" | "procedures",
  ) =>
    (
      await supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("resident_id", id)
        .not("archived_at", "is", null)
    ).count ?? 0;
  const ra = t.recordArchive;
  const archivedToggle = (count: number) => (
    <ShowArchivedToggle
      count={count}
      shown={showArchived}
      href={`/residents/${id}/${section}${showArchived ? "" : "?archived=1"}`}
      labels={{ hidden: ra.archivedHidden, show: ra.showArchived, hide: ra.hideArchived }}
    />
  );
  const archivedList = <T extends { id: string; archive_reason: string | null }>(
    rows: T[],
    render: (row: T) => React.ReactNode,
  ) =>
    showArchived &&
    rows.length > 0 && (
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted">{ra.archivedHeading(rows.length)}</h2>
        <RecordList
          rows={rows}
          empty=""
          render={(row) => (
            <div className="flex flex-col gap-1 opacity-80">
              {render(row)}
              {row.archive_reason && (
                <span className="text-xs text-muted">{ra.reason(row.archive_reason)}</span>
              )}
            </div>
          )}
        />
      </section>
    );


  // Hashtag links written on this resident's notes. The link policies decide which a login may read (the note's own
  // read activity and resident.record), so a login without them simply gets none.
  // Photos, clinic visits and blood tests draw no notes, so they do not ask.
  const tagMap: Awaited<ReturnType<typeof loadNoteTags>> = ["photos", "clinic-visits", "blood-tests"].includes(section) ? new Map() : await loadNoteTags(supabase, id);

  const ctx: SectionContext = {
    id,
    resident,
    residentState,
    isDeceased,
    perms,
    t,
    locale,
    supabase,
    showArchived,
    noteTags: (table, column, rowId) => tagMap.get(noteKey(table, column, rowId)) ?? [],
    photoSelect,
    contactEmbed,
    canArchive,
    archivedCount,
    archivedToggle,
    archivedList,
  };
  const body = await RENDERERS[section]?.(ctx);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${id}`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <h1 className="flex items-center gap-3 text-2xl font-semibold text-foreground">
        {SectionIcon && (
          <SectionIcon aria-hidden="true" className="h-6 w-6 shrink-0 text-muted" />
        )}
        {title}
      </h1>
      {/* The clinic-visit and procedure views are where a doctor reads a chip
          against a scanner, or finds it missing and records it (0116). */}
      {/* #pgfx4 t1: Procedures no longer shows the chip line (Lutan: a chip is still recorded elsewhere, on the hub). */}
      {/* Clinic visits shows a recorded number only, with no button to record one (#pgfx2, asked by Lutan). */}
      {section === "clinic-visits" && resident.microchip_number && (
        <MicrochipLine
          residentId={id}
          number={resident.microchip_number}
          implantedOn={resident.microchip_implanted_on}
          canEdit={false}
        />
      )}
      {body}
    </main>
  );
}
