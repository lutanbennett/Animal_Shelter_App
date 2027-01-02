"use client";

import { labelIn, type Labels } from "@/lib/i18n/labels";
import { Fragment, useCallback, useRef, useState, type ReactNode } from "react";
import Link from "@/components/Link";
import { Check, HandHeart, History, Pencil } from "lucide-react";
import type { AppealStatus } from "@/lib/appeals/state";
import type { Platform } from "@/lib/memes/platforms";
import { SharedOn } from "@/app/memes/PlatformIcon";
import { can, type Permissions } from "@/lib/permissions/can";
import {
  DeceasedBanner,
  DeceasedRestoreNotice,
  type DeceasedArchive,
} from "./deceased/DeceasedBanner";
import {
  StatCard,
  type StatCardAction,
  type StatCardTone,
} from "@/components/StatCard";
import type { BloodStatus } from "@/lib/medical/blood-status";
import { HUB_TAB_ICONS, PLACEMENT_ICONS, SECTION_ICONS } from "@/components/hub-icons";
import {
  PLACEMENT_ACTION_PATHS,
  placementActionsFor,
} from "@/lib/placements/available";
import {
  formatAge,
  formatDate,
  formatWeightDelta,
  formatWeightKg,
  todayIso,
} from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { PhotoViewer, type ViewerPhoto } from "@/components/PhotoViewer";
import { loadViewerPhotos } from "./viewer-photos";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/locales";
import {
  statusLabel,
  speciesLabel,
  sexLabel,
  sizeLabel,
  compatibilityLabel,
  energyLevelLabel,
} from "@/lib/i18n/enum-labels";
import { residentText } from "@/lib/residents/labels";
import { MEDICAL_SECTIONS, type HubSectionKey } from "@/lib/residents/section-reads";
import type { AdoptionProfile } from "@/components/AdoptionProfileFields";
import { ZoneName } from "@/components/ZoneName";
import { MicrochipLine } from "@/components/MicrochipForm";
import { ShareButton } from "@/components/ShareButton";
import { TranslationPanel } from "@/components/TranslationPanel";
import { placeName } from "@/lib/enclosures/names";
import { residentTagPath } from "@/lib/tags/links";
import type { TranslationRow } from "@/lib/translations/types";
import { NoteText } from "@/components/NoteText";
import type { NoteTag } from "@/lib/note-tags/text";

export type Resident = {
  id: string;
  name: string;
  resident_code: string;
  thai_name: string | null;
  other_names: string | null;
  species: string | null;
  breed: string | null;
  labels: Labels;
  sex: string | null;
  size: string | null;
  estimated_age_years: number | null;
  age_estimated_on: string | null;
  blood_test_interval_months: number;
  microchip_number: string | null;
  microchip_implanted_on: string | null;
  intake_date: string | null;
  bio: string | null;
  temperament_notes: string | null;
  past_story_notes: string | null;
  hook_line: string | null;
  ideal_home: string | null;
  behaviour_notes: string | null;
  profile_photo_drive_file_id: string | null;
  ready_for_adoption: boolean;
  is_public_visible: boolean;
  drive_folder_id: string | null;
  deceased_summary_drive_file_id: string | null;
  deceased_index_drive_file_id: string | null;
  deceased_archived_at: string | null;
} & AdoptionProfile;

export type ResidentStatus = {
  current_status: string | null;
  enclosure_id: string | null;
  enclosure_name: string | null;
  labels: Labels;
  zone_id: string | null;
  zone_name: string | null;
  zone_internal: boolean | null;
  zone_colour: string | null;
};

export type MissingImmunizationRow = {
  immunization_type_id: string;
  immunization_type_name: string;
};

export type ScheduledVisitRow = { appointment_date: string; status: string };

export type PrescriptionRow = {
  id: string;
  start_date: string;
  end_date: string | null;
  medication: { name: string } | null;
};

export type DietRow = {
  id: string;
  start_date: string;
  end_date: string | null;
  diet_types: { name: string } | null;
};

export type WeightRow = { id: string; date: string; weight_kg: number };
export type ProcedureRow = {
  id: string;
  date: string;
  procedure_types: { name: string } | null;
};
export type BloodTestRow = { id: string; date: string };

/** The hub's Adoption updates card (0097). */
export type AdoptionUpdatesSummary = {
  count: number;
  latest: { received_on: string; channel: string | null } | null;
  /** Has had an Adopt placement, now or before a return to the shelter. */
  everAdopted: boolean;
  /** Admin, management or staff, on a resident who has been adopted. */
  canAdd: boolean;
};

const STATUS_TONE: Record<string, StatCardTone> = {
  Hospitalised: "warning",
  Deceased: "neutral",
  Fostered: "success",
  Adopted: "success",
  Unassigned: "warning",
  Outreach: "success",
  Resident: "success",
};

const STATUS_BADGE_CLASSES: Record<StatCardTone, string> = {
  success: "bg-success/15 text-success",
  warning: "bg-primary/15 text-primary",
  attention: "bg-warning/15 text-warning",
  danger: "bg-danger/15 text-danger",
  neutral: "bg-surface-hover text-muted",
};

// #btcrd: the chip inside the Blood tests card. Every chip carries its words; the colour never carries the meaning alone.
const BLOOD_CHIP_CLASSES: Record<BloodStatus["kind"], string> = {
  never: "bg-warning/15 text-warning",
  overdue: "bg-warning/15 text-warning",
  outOfRange: "bg-danger/15 text-danger",
  inRange: "bg-success/15 text-success",
};

function BloodChip({ status, t, locale }: { status: BloodStatus; t: Dictionary; locale: Locale }) {
  const words = t.residents.hub.bloodChip;
  const label =
    status.kind === "never"
      ? words.never
      : status.kind === "overdue"
        ? status.dueOn
          ? words.overdueSince(formatDate(status.dueOn, locale))
          : words.overdueNoCbc
        : status.kind === "outOfRange"
          ? words.outOfRange
          : words.inRange;
  return (
    <span
      data-blood-chip={status.kind}
      className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${BLOOD_CHIP_CLASSES[status.kind]}`}
    >
      {status.kind === "inRange" && <Check aria-hidden="true" className="h-3 w-3" />}
      {label}
    </span>
  );
}

function tabButtonClass(active: boolean) {
  return `flex min-h-11 flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition ${
    active
      ? "bg-primary text-primary-foreground"
      : "text-muted hover:text-foreground"
  }`;
}

export function ResidentHub({
  resident,
  status,
  isDeceased,
  dateOfDeath,
  causeOfDeath,
  archive,
  showTile,
  showTimeline,
  medicalEdit,
  canEditResident,
  perms,
  canRecordDeath,
  canUndoDeath,
  canManageTranslations,
  canSetMicrochip,
  translations,
  noteTags,
  mentionedIn,
  carerName,
  hospitalPreviousEnclosureName,
  placementHistoryCount,
  immunizationRecordCount,
  missingMandatoryImmunizations,
  scheduledVisits: scheduled,
  visitCount,
  prescriptions,
  diets,
  weightEntries,
  procedures,
  bloodTests,
  photoCount,
  appeals,
  memes,
  reels,
  adoptionUpdates,
  now,
  originStory = null,
  shareOrigin,
  backHref,
}: {
  /** The resident's non-medical photos (page.tsx filters), for the header's photo viewer. */
  backHref: string;
  resident: Resident;
  status: ResidentStatus | null;
  isDeceased: boolean;
  dateOfDeath: string | null;
  causeOfDeath: string | null;
  /**
   * Where the Drive archive got to. Read when isDeceased, and for a living
   * resident too: columns still set after a withdrawn death mean the Drive
   * restore didn't finish.
   */
  archive: DeceasedArchive;
  /** Which parts of the record this login may read (section-reads.ts, the map the section pages use). A tile is drawn only when true; the group heading and phone tab go when none of its tiles is. */
  showTile: Record<HubSectionKey, boolean>;
  /** The timeline tile (#rtmln t3, t4): drawn when the login may open the Medical or the Placement timeline. */
  showTimeline: boolean;
  /** Which medical sections this login may add to (can(...,"edit")); the buttons follow it, as the pages do. */
  medicalEdit: Record<"diet" | "immunizations" | "visits" | "prescriptions" | "weight" | "procedures", boolean>;
  /** May edit the record (resident.record at edit); the pencil is drawn only then, as the edit page asks the same. */
  canEditResident: boolean;
  /** This login's permissions: the Housing buttons follow them (placementActionsFor). */
  perms: Permissions | null;
  /** Whoever holds placement.death (the Manage medical card) (and retry an archive). */
  canRecordDeath: boolean;
  /** Admin only: may withdraw a death recorded in error (and retry its Drive restore). */
  canUndoDeath: boolean;
  /** Admin/management: may write and approve the other-language text. */
  canManageTranslations: boolean;
  /** Admin, staff or a doctor (in scope, or they could not see the hub): may record the chip (0116). */
  canSetMicrochip: boolean;
  /** The resident's rows in `translations` (bio, temperament, past story). */
  translations: TranslationRow[];
  carerName: string | null;
  /** Where the resident was before going into hospital, while they're there. */
  hospitalPreviousEnclosureName: string | null;
  placementHistoryCount: number;
  immunizationRecordCount: number;
  missingMandatoryImmunizations: MissingImmunizationRow[];
  scheduledVisits: ScheduledVisitRow[];
  /** Every visit not cancelled. */
  visitCount: number;
  prescriptions: PrescriptionRow[];
  diets: DietRow[];
  weightEntries: WeightRow[];
  procedures: { count: number; latest: ProcedureRow | null };
  bloodTests: { count: number; latest: BloodTestRow | null; status?: BloodStatus | null };
  photoCount: number;
  /** Sponsorship drives for this resident (0210); null when this login may not run them. */
  appeals: { count: number; latestId: string | null; latestStatus: AppealStatus | null } | null;
  /** Memes featuring this resident (0223), newest first; null when this login may not browse the library. */
  memes: { total: number; shown: { id: string; drive_file_id: string; title: string; platforms: Platform[] }[] } | null;
  reels: { total: number; shown: { id: string; description: string; date_taken: string; platforms: Platform[] }[] } | null;
  adoptionUpdates: AdoptionUpdatesSummary;
  /** Tagged residents in this resident's own notes, by column (behaviour_notes, ...). */
  noteTags: Record<string, NoteTag[]>;
  /** The "Mentioned in" list, drawn by the server. */
  mentionedIn: ReactNode;
  /** Server-computed timestamp (ISO string) — avoids calling Date.now() during render. */
  now: string;
  /** The resident's origin, when it has a story and the login may open it (#ostry t3). */
  originStory?: { id: string; name: string } | null;
  shareOrigin: string | null;
}) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<"info" | "medical">("info");
  // A heading over no tiles says something false in a smaller way: the Medical group goes when no medical part is readable.
  const showMedical = MEDICAL_SECTIONS.some((k) => showTile[k]);

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  const base = `/residents/${resident.id}`;
  const [viewerOpen, setViewerOpen] = useState(false);
  // The other pictures are read the first time the viewer opens (#pgown t4). Null = not read yet; a failed read
  // leaves the viewer with the profile photo alone and is tried again on the next open.
  const [otherPhotos, setOtherPhotos] = useState<ViewerPhoto[] | null>(null);
  const openViewer = () => {
    setViewerOpen(true);
    if (!otherPhotos) loadViewerPhotos(resident.id).then((list) => list && setOtherPhotos(list), () => {});
  };
  const photoButtonRef = useRef<HTMLButtonElement>(null);
  const closeViewer = useCallback(() => {
    setViewerOpen(false);
    photoButtonRef.current?.focus();
  }, []);
  // The profile photo first (it is what was tapped), then the other non-medical ones.
  const viewerList: ViewerPhoto[] = resident.profile_photo_drive_file_id
    ? [
        {
          drive_file_id: resident.profile_photo_drive_file_id,
          file_name: otherPhotos?.find((p) => p.drive_file_id === resident.profile_photo_drive_file_id)?.file_name ?? null,
        },
        ...(otherPhotos ?? []).filter((p) => p.drive_file_id !== resident.profile_photo_drive_file_id),
      ]
    : [];

  const chipHere = canSetMicrochip && !canEditResident;

  // Housing & status. A hospitalised resident is off-site in medical care,
  // and a fostered or adopted one is living with a carer, so the card says
  // that (and where they'll come back to, or who they're with) instead of
  // naming the Lifecycle pseudo-enclosure as if it were a kennel.
  const currentStatus = status?.current_status ?? "Unknown";
  // The flag is cleared on adoption and death, but older rows still carry it:
  // an adopted or deceased resident is not waiting for a home (F-20).
  const waitingForHome =
    resident.ready_for_adoption && !isDeceased && currentStatus !== "Adopted";
  const isHospitalised = currentStatus === "Hospitalised";
  const isWithCarer = currentStatus === "Fostered" || currentStatus === "Adopted";
  const housingTone = STATUS_TONE[currentStatus] ?? "neutral";
  const housingDetail = isHospitalised
    ? [
        t.residents.hub.inHospitalDetail,
        hospitalPreviousEnclosureName &&
          t.residents.hub.hospitalReturnsTo(hospitalPreviousEnclosureName),
      ]
        .filter(Boolean)
        .join(" · ")
    : currentStatus === "Fostered"
      ? carerName
        ? t.residents.hub.fosteredWith(carerName)
        : t.residents.hub.fosteredNoCarer
      : currentStatus === "Adopted"
        ? carerName
          ? t.residents.hub.adoptedBy(carerName)
          : t.residents.hub.adoptedNoCarer
        : placedDetail();

  /** Enclosure · zone (with its dot) · carer, or the history count when none is known. */
  function placedDetail(): ReactNode {
    const enclosureName = placeName(locale, status?.enclosure_name, labelIn(status?.labels, "enclosure_name", "th"));
    const zoneName = placeName(locale, status?.zone_name, labelIn(status?.labels, "zone_name", "th"));
    const parts: ReactNode[] = [
      enclosureName,
      zoneName && <ZoneName key="zone" name={zoneName} colour={status?.zone_colour} />,
      carerName && t.residents.hub.carer(carerName),
    ].filter(Boolean);
    if (parts.length === 0) return t.residents.hub.historyEntries(placementHistoryCount);
    return parts.map((part, i) => (
      <Fragment key={i}>
        {i > 0 && " · "}
        {part}
      </Fragment>
    ));
  }
  // Which placement actions apply depends on the lifecycle status — see
  // availablePlacementActions() for the table.
  const housingActions: StatCardAction[] = placementActionsFor(perms, isDeceased ? "Deceased" : currentStatus).map((key) => ({
    href: `${base}${PLACEMENT_ACTION_PATHS[key]}`,
    label: t.residents.hub.placementActions[key],
    icon: PLACEMENT_ICONS[key],
  }));

  // A dead resident's record takes the same buttons as a living one (#dclck t3): the database refuses only a date after death.
  const medicalActions = (section: keyof typeof medicalEdit, actions: StatCardAction[]) =>
    !medicalEdit[section] ? [] : actions;

  // Booking asks visit.book, the activity /clinic-visits/new and its action check, not medical.visits at edit,
  // so it is gated on its own rather than through medicalActions (visits has no other action on this tile).
  const bookVisitActions = (actions: StatCardAction[]) =>
    !can(perms, "visit.book") ? [] : actions;

  // Immunizations — we can only tell "recorded" vs "missing mandatory type"
  // today; due-date/interval tracking isn't in the data model yet (see
  // docs/decisions.md), so there's no "upcoming" bucket until that lands.
  const missingCount = missingMandatoryImmunizations.length;
  const immunizationTone: StatCardTone = missingCount > 0 ? "attention" : "success";
  const immunizationValue =
    missingCount > 0
      ? t.residents.hub.immunizationsMissing(missingCount)
      : t.residents.hub.immunizationsRecorded(immunizationRecordCount);
  const immunizationDetail =
    missingCount > 0
      ? missingMandatoryImmunizations
          .slice(0, 2)
          .map((m) => m.immunization_type_name)
          .join(", ") + (missingCount > 2 ? ", …" : "")
      : t.residents.hub.allMandatoryOnFile;

  // Clinic visits — genuinely computable overdue/upcoming from real dates.
  const nowMs = new Date(now).getTime();
  const upcoming = scheduled
    .filter((a) => new Date(a.appointment_date).getTime() >= nowMs)
    .sort(
      (a, b) =>
        new Date(a.appointment_date).getTime() -
        new Date(b.appointment_date).getTime(),
    );
  const overdue = scheduled.filter(
    (a) => new Date(a.appointment_date).getTime() < nowMs,
  );
  const visitTone: StatCardTone =
    overdue.length > 0 ? "attention" : upcoming.length > 0 ? "warning" : "neutral";
  const visitValue =
    overdue.length > 0
      ? t.residents.hub.vetOverdue(overdue.length)
      : upcoming.length > 0
        ? t.residents.hub.vetUpcoming(upcoming.length)
        : t.residents.hub.vetNoneScheduled;
  const visitDetail = upcoming[0]
    ? t.residents.hub.vetNext(formatDate(upcoming[0].appointment_date, locale))
    : overdue.length > 0
      ? t.residents.hub.vetPastDue
      : t.residents.hub.vetTotalVisits(visitCount);

  // Prescriptions
  const today = todayIso(new Date(now));
  const activePrescriptions = prescriptions.filter(
    (p) => !p.end_date || p.end_date >= today,
  );
  const prescriptionTone: StatCardTone =
    activePrescriptions.length > 0 ? "warning" : "neutral";
  const prescriptionDetail = activePrescriptions[0]?.medication?.name
    ? activePrescriptions.map((p) => p.medication?.name).filter(Boolean).join(", ")
    : t.residents.hub.noActivePrescriptions;

  // Diet — a closed record has no current diet whatever the dates say.
  const currentDiets = isDeceased
    ? []
    : diets.filter((d) => !d.end_date || d.end_date >= today);
  const dietDetail = currentDiets[0]?.diet_types?.name
    ? currentDiets.map((d) => d.diet_types?.name).filter(Boolean).join(", ")
    : t.residents.hub.noCurrentDiets;

  // Weight
  const latestWeight = weightEntries[0];
  const previousWeight = weightEntries[1];
  const weightTrend =
    latestWeight && previousWeight
      ? latestWeight.weight_kg - previousWeight.weight_kg
      : null;
  const weightValue = latestWeight
    ? formatWeightKg(latestWeight.weight_kg, locale)
    : t.residents.hub.weightNoData;
  const weightDetail = latestWeight
    ? `${formatDate(latestWeight.date, locale)}${
        weightTrend != null
          ? ` · ${weightTrend > 0 ? "▲" : weightTrend < 0 ? "▼" : "—"} ${formatWeightDelta(weightTrend, locale)}`
          : ""
      }`
    : t.residents.hub.weightNotRecorded;

  // Procedures / blood tests — simple counts for now.
  const latestProcedure = procedures.latest;
  const latestBloodTest = bloodTests.latest;

  // All but behaviour notes are public (on /adopt) and carry a translation
  // row; behaviour notes are staff-only and don't.
  const translationFor = (column: string) =>
    translations.find((row) => row.column_name === column) ?? null;
  const bioFields = [
    { label: t.residents.hub.bioLabels.hookLine, value: resident.hook_line, translation: translationFor("hook_line") },
    { label: t.residents.hub.bioLabels.bio, value: resident.bio, translation: translationFor("bio") },
    { label: t.residents.hub.bioLabels.temperament, value: resident.temperament_notes, column: "temperament_notes", translation: translationFor("temperament_notes") },
    { label: t.residents.hub.bioLabels.pastStory, value: resident.past_story_notes, column: "past_story_notes", translation: translationFor("past_story_notes") },
    { label: t.residents.hub.bioLabels.idealHome, value: resident.ideal_home, translation: translationFor("ideal_home") },
    { label: t.residents.hub.bioLabels.behaviour, value: resident.behaviour_notes, column: "behaviour_notes", translation: null },
  ].filter((f) => f.value);

  // The adoption recommendation (0060), set fields only — what /adopt/[id]
  // shows as "Is {name} right for you?".
  const fl = t.residents.new.fields;
  const adoptionFields = [
    { label: fl.colour, value: residentText(locale, resident.colour, labelIn(resident.labels, "colour", locale)) },
    {
      label: fl.desexed,
      value: resident.is_desexed == null ? null : resident.is_desexed ? t.common.yes : t.common.no,
    },
    { label: fl.goodWithDogs, value: compatibilityLabel(t, resident.good_with_dogs) },
    { label: fl.goodWithCats, value: compatibilityLabel(t, resident.good_with_cats) },
    { label: fl.goodWithChildren, value: compatibilityLabel(t, resident.good_with_children) },
    { label: fl.energyLevel, value: energyLevelLabel(t, resident.energy_level) },
  ].filter((f): f is { label: string; value: string } => Boolean(f.value));

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={backHref} className="text-sm text-muted hover:text-foreground">
        {t.residents.hub.backToResidents}
      </Link>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          {resident.profile_photo_drive_file_id ? (
            <>
              <button
                ref={photoButtonRef}
                type="button"
                onClick={openViewer}
                aria-label={t.residents.hub.viewPhotoLarge(displayName)}
                className="shrink-0 rounded-lg max-sm:self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <img
                  src={driveImageUrl(resident.profile_photo_drive_file_id, 160)}
                  alt=""
                  className="h-20 w-20 rounded-lg border border-border object-cover"
                />
              </button>
              {viewerOpen && (
                <PhotoViewer
                  photos={viewerList}
                  startIndex={0}
                  onClose={closeViewer}
                  footer={
                    <Link href={`${base}/photos`} className="font-medium underline">
                      {t.residents.hub.seeAllPhotos}
                    </Link>
                  }
                />
              )}
            </>
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-hover text-center text-xs text-muted">
              {t.residents.hub.noPhoto}
            </div>
          )}
          {/* min-w-0 on the text column and wrap on the name row: at 375px
              the column was as wide as its widest line (423px of content),
              which left the edit pencil 8px on screen and Record death off
              it. Now the icons drop under the name when there is no room. */}
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="min-w-0 break-words text-2xl font-semibold text-foreground">
                {displayName}
              </h1>
              <span className="rounded-full bg-surface-hover px-2 py-0.5 text-xs font-medium text-muted">
                {resident.resident_code}
              </span>
              {/* After death the edit page offers only the bio and photos
                  (0052); record-death is never offered twice. */}
              {canEditResident && (
                <Link
                  href={`${base}/edit`}
                  title={t.residents.hub.editResident}
                  aria-label={t.residents.hub.editResident}
                  className="inline-flex items-center gap-1 rounded p-1 text-sm text-muted hover:bg-surface-hover hover:text-foreground"
                >
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                  <span className="md:sr-only">{t.residents.hub.editResident}</span>
                </Link>
              )}
              {!isDeceased && canRecordDeath && (
                <Link
                  href={`${base}/deceased`}
                  title={t.residents.deceased.recordButton}
                  aria-label={t.residents.deceased.recordButton}
                  className="inline-flex items-center gap-1 rounded p-1 text-sm text-muted hover:bg-surface-hover hover:text-foreground"
                >
                  <PLACEMENT_ICONS.deceased aria-hidden="true" className="h-4 w-4" />
                  <span className="md:sr-only">{t.residents.deceased.recordButton}</span>
                </Link>
              )}
            </div>
            <p className="text-sm text-muted">
              {[
                speciesLabel(t, resident.species),
                residentText(locale, resident.breed, labelIn(resident.labels, "breed", locale)),
                sexLabel(t, resident.sex),
                sizeLabel(t, resident.size),
              ]
                .filter(Boolean)
                .join(" · ") || t.residents.hub.speciesUnknown}
            </p>
            {!resident.size && (
              <p className="text-xs text-warning">
                {canEditResident ? (
                  <Link href={`/residents/${resident.id}/edit`} className="underline">
                    {t.residents.hub.sizeMissing}
                  </Link>
                ) : (
                  t.residents.hub.sizeMissing
                )}
              </p>
            )}
            {/* The number only when there is one. Recording and correcting it
                is in Edit; a login that records chips but cannot edit keeps
                the button here. */}
            {(resident.microchip_number || chipHere) && (
              <MicrochipLine
                residentId={resident.id}
                number={resident.microchip_number}
                implantedOn={resident.microchip_implanted_on}
                canEdit={chipHere}
                quiet
              />
            )}
            <p className="text-sm text-muted">
              {formatAge(t, resident.estimated_age_years, resident.age_estimated_on)}
            </p>
            {/* The link to pass on. The RFID card's address is copied from the
                residents list. */}
            <div className="mt-1">
              <ShareButton
                title={displayName}
                path={residentTagPath(resident.resident_code)}
                origin={shareOrigin}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_BADGE_CLASSES[housingTone]}`}
          >
            {statusLabel(t, currentStatus)}
          </span>
          {waitingForHome && (
            <span className="rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">
              {t.residents.hub.readyForAdoption}
            </span>
          )}
          {isDeceased && dateOfDeath && (
            <span className="rounded-full bg-surface-hover px-3 py-1 text-xs text-muted">
              {t.residents.hub.passed(formatDate(dateOfDeath, locale))}
            </span>
          )}
          {resident.intake_date && (
            <span className="rounded-full bg-surface-hover px-3 py-1 text-xs text-muted">
              {t.residents.hub.since(formatDate(resident.intake_date, locale))}
            </span>
          )}
        </div>
      </div>

      {isDeceased && (
        <DeceasedBanner
          residentId={resident.id}
          dateOfDeath={dateOfDeath}
          causeOfDeath={causeOfDeath}
          archive={archive}
          canRetryArchive={canRecordDeath}
          canUndo={canUndoDeath}
        />
      )}
      {!isDeceased &&
        (archive.archivedAt || archive.summaryDriveFileId || archive.indexDriveFileId) && (
          <DeceasedRestoreNotice residentId={resident.id} canRetry={canUndoDeath} />
        )}

      <div className={`${showMedical ? "flex" : "hidden"} gap-1 rounded-lg border border-border bg-surface p-1 md:hidden`}>
        <button
          type="button"
          onClick={() => setTab("info")}
          className={tabButtonClass(tab === "info")}
        >
          <HUB_TAB_ICONS.info aria-hidden="true" className="h-4 w-4" />
          {t.residents.hub.overview}
        </button>
        {showMedical && (
          <button
            type="button"
            onClick={() => setTab("medical")}
            className={tabButtonClass(tab === "medical")}
          >
            <HUB_TAB_ICONS.medical aria-hidden="true" className="h-4 w-4" />
            {t.residents.hub.medical}
          </button>
        )}
      </div>

      {/* One column on an upright iPad: two left too little room, and tile words broke. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          className={`${tab === "info" ? "flex" : "hidden"} flex-col gap-4 md:flex`}
        >
          <h2 className="text-lg font-semibold text-foreground">
            {t.residents.hub.generalInformation}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {showTile["housing"] && (
              <StatCard
                title={t.residents.hub.housingStatus}
                icon={
                  isHospitalised
                    ? PLACEMENT_ICONS.hospital
                    : isWithCarer
                      ? PLACEMENT_ICONS.rehome
                      : SECTION_ICONS.housing
                }
                value={
                  isHospitalised
                    ? t.residents.hub.inHospital
                    : statusLabel(t, currentStatus)
                }
                detail={housingDetail}
                tone={housingTone}
                href={`${base}/housing`}
                actions={housingActions}
              />
            )}
            {showTile["photos"] && (
              <StatCard
                title={t.residents.hub.photos}
                icon={SECTION_ICONS.photos}
                value={`${photoCount}`}
                detail={t.residents.hub.photosDetail}
                tone="neutral"
                href={`${base}/photos`}
              />
            )}
            {appeals && (
              <StatCard
                title={t.appealsAdmin.hubCard.title}
                icon={HandHeart}
                value={`${appeals.count}`}
                detail={
                  appeals.count === 0 || !appeals.latestStatus
                    ? t.appealsAdmin.hubCard.none
                    : appeals.count === 1
                      ? t.appealsAdmin.hubCard.one(t.appealsAdmin.status[appeals.latestStatus])
                      : t.appealsAdmin.hubCard.many(appeals.count, t.appealsAdmin.status[appeals.latestStatus])
                }
                tone={appeals.latestStatus === "live" ? "success" : "neutral"}
                href={appeals.latestId ? `/management/campaigns/${appeals.latestId}` : `/management/campaigns/new?resident=${resident.id}`}
                actions={[{ href: `/management/campaigns/new?resident=${resident.id}`, label: t.appealsAdmin.hubCard.start }]}
              />
            )}
            {/* Any resident ever adopted keeps the card, returned or not —
                the news from their time away stays on the record
                (docs/decisions.md, 2026-09-27). */}
            {showTile["adoption-updates"] && (adoptionUpdates.everAdopted || adoptionUpdates.count > 0) && (
              <StatCard
                title={t.adoptionUpdates.title}
                icon={SECTION_ICONS["adoption-updates"]}
                value={`${adoptionUpdates.count}`}
                detail={
                  adoptionUpdates.latest
                    ? t.adoptionUpdates.latest(
                        formatDate(adoptionUpdates.latest.received_on, locale),
                        adoptionUpdates.latest.channel &&
                          ((t.adoptionUpdates.channels as Record<string, string>)[adoptionUpdates.latest.channel] ?? adoptionUpdates.latest.channel),
                      )
                    : t.adoptionUpdates.noneYet
                }
                tone={adoptionUpdates.count > 0 ? "success" : "neutral"}
                href={`${base}/adoption-updates`}
                actions={
                  adoptionUpdates.canAdd
                    ? [{ href: `${base}/adoption-updates/new`, label: t.adoptionUpdates.addUpdate }]
                    : []
                }
              />
            )}
            {showTile["diet"] && (
              <StatCard
                title={t.residents.hub.diet}
                icon={SECTION_ICONS.diet}
                value={t.residents.hub.dietsActive(currentDiets.length)}
                detail={dietDetail}
                tone={currentDiets.length > 0 ? "success" : "neutral"}
                href={`${base}/diet`}
                actions={medicalActions("diet", [
                  {
                    href: `/diets/new?residentId=${resident.id}`,
                    label: t.residents.hub.addDiet,
                  },
                ])}
              />
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-2 text-sm font-medium text-muted">
              {t.residents.hub.bioBehaviour}
            </h3>
            {originStory && (
              <p className="mb-3 text-sm">
                <Link href={`/admin/origins/${originStory.id}`} className="text-primary hover:underline">
                  {t.residents.hub.originStoryLink.replace("{name}", originStory.name)}
                </Link>
              </p>
            )}
            {bioFields.length > 0 ? (
              <dl className="flex flex-col gap-3">
                {bioFields.map((f) => (
                  <div key={f.label}>
                    <dt className="text-xs font-medium text-muted">
                      {f.label}
                    </dt>
                    <dd className="whitespace-pre-line text-sm text-foreground">
                      {f.value && "column" in f && f.column ? <NoteText text={f.value} tags={noteTags[f.column] ?? []} /> : f.value}
                    </dd>
                    {f.translation && (
                      <dd className="mt-1">
                        <TranslationPanel
                          key={f.translation.id + f.translation.updated_at}
                          row={f.translation}
                          canManage={canManageTranslations}
                        />
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted">{t.residents.hub.noBioNotes}</p>
            )}
          </div>

          {!isDeceased && (
            <div className="rounded-lg border border-border bg-surface p-4">
              <h3 className="mb-2 text-sm font-medium text-muted">
                {t.residents.hub.adoptionProfile}
              </h3>
              {adoptionFields.length > 0 ? (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                  {adoptionFields.map((f) => (
                    <div key={f.label}>
                      <dt className="text-xs font-medium text-muted">{f.label}</dt>
                      <dd className="text-sm text-foreground">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted">{t.residents.hub.noAdoptionProfile}</p>
              )}
            </div>
          )}

          {/* The memes this resident is in (0223). Drawn only when the server handed a list: a login without
              social.library gets null and never learns a meme exists here. Six newest; the library has the rest. */}
          {memes && (
            <div className="flex flex-col gap-2 rounded border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">{t.memes.hub.title}</h3>
                <Link href="/memes" className="text-sm font-medium text-primary hover:underline">
                  {t.memes.hub.open}
                </Link>
              </div>
              {memes.total === 0 ? (
                <p className="text-sm text-muted">{t.memes.hub.none}</p>
              ) : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {memes.shown.map((meme) => (
                    <li key={meme.id}>
                      <Link href={`/memes/${meme.id}`} className="flex flex-col gap-1 rounded focus:outline-none focus:ring-2 focus:ring-primary/40">
                        <img
                          src={driveImageUrl(meme.drive_file_id, 160)}
                          alt={t.memes.imageAlt(meme.title)}
                          loading="lazy"
                          className="aspect-square w-full rounded border border-border object-cover"
                        />
                        <span className="line-clamp-1 text-xs text-foreground">{meme.title}</span>
                        <SharedOn platforms={meme.platforms} names={t.memes.platforms} notSharedYet={t.memes.notSharedYet} sharedOn={t.memes.sharedOn} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {memes.total > memes.shown.length && <p className="text-xs text-muted">{t.memes.hub.more(memes.total - memes.shown.length)}</p>}
            </div>
          )}

          {/* The reels this resident is in (0322): like the memes above, only when the server handed a list. A reel has
              no still image, so it is listed as the first line of its description and its date. */}
          {reels && (
            <div className="flex flex-col gap-2 rounded border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">{t.reels.hub.title}</h3>
                <Link href="/reels" className="text-sm font-medium text-primary hover:underline">
                  {t.reels.hub.open}
                </Link>
              </div>
              {reels.total === 0 ? (
                <p className="text-sm text-muted">{t.reels.hub.none}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {reels.shown.map((reel) => (
                    <li key={reel.id}>
                      <Link href={`/reels/${reel.id}`} className="flex flex-col gap-0.5 rounded focus:outline-none focus:ring-2 focus:ring-primary/40">
                        <span className="line-clamp-1 text-sm text-foreground">{reel.description.split("\n")[0] || formatDate(reel.date_taken, locale)}</span>
                        <span className="text-xs text-muted">{formatDate(reel.date_taken, locale)}</span>
                        <SharedOn platforms={reel.platforms} names={t.memes.platforms} notSharedYet={t.memes.notSharedYet} sharedOn={t.memes.sharedOn} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {reels.total > reels.shown.length && <p className="text-xs text-muted">{t.reels.hub.more(reels.total - reels.shown.length)}</p>}
            </div>
          )}
        </section>

        {showMedical && (
          <section
            className={`${tab === "medical" ? "flex" : "hidden"} flex-col gap-4 md:flex`}
          >
            <h2 className="text-lg font-semibold text-foreground">
              {t.residents.hub.medicalHeading}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {showTile["immunizations"] && (
                <StatCard
                  title={t.residents.hub.immunizations}
                  icon={SECTION_ICONS.immunizations}
                  value={immunizationValue}
                  detail={immunizationDetail}
                  tone={immunizationTone}
                  href={`${base}/immunizations`}
                  actions={medicalActions("immunizations", [
                    {
                      href: `/immunizations/new?residentId=${resident.id}`,
                      label: t.residents.sections.logImmunization,
                    },
                  ])}
                />
              )}
              {showTile["clinic-visits"] && (
                <StatCard
                  title={t.residents.hub.vetAppointments}
                  icon={SECTION_ICONS["clinic-visits"]}
                  value={visitValue}
                  detail={visitDetail}
                  tone={visitTone}
                  href={`${base}/clinic-visits`}
                  actions={bookVisitActions([
                    {
                      href: `/clinic-visits/new?residentId=${resident.id}`,
                      label: t.residents.sections.bookVetVisit,
                    },
                  ])}
                />
              )}
              {showTile["prescriptions"] && (
                <StatCard
                  title={t.residents.hub.prescriptions}
                  icon={SECTION_ICONS.prescriptions}
                  value={t.residents.hub.prescriptionsActive(activePrescriptions.length)}
                  detail={prescriptionDetail}
                  tone={prescriptionTone}
                  href={`${base}/prescriptions`}
                  actions={medicalActions("prescriptions", [
                    {
                      href: `/prescriptions/new?residentId=${resident.id}`,
                      label: t.residents.hub.addPrescription,
                    },
                  ])}
                />
              )}
              {showTile["weight"] && (
                <StatCard
                  title={t.residents.hub.weight}
                  icon={SECTION_ICONS.weight}
                  value={weightValue}
                  detail={weightDetail}
                  tone="neutral"
                  href={`${base}/weight`}
                  actions={medicalActions("weight", [
                    {
                      href: `/weight/new?residentId=${resident.id}`,
                      label: t.residents.sections.logWeight,
                    },
                  ])}
                />
              )}
              {showTile["procedures"] && (
                <StatCard
                  title={t.residents.hub.procedures}
                  icon={SECTION_ICONS.procedures}
                  value={`${procedures.count}`}
                  detail={
                    latestProcedure
                      ? t.residents.hub.proceduresLast(
                          latestProcedure.procedure_types?.name ?? t.procedures.unknownType,
                          formatDate(latestProcedure.date, locale),
                        )
                      : t.residents.hub.proceduresNone
                  }
                  tone="neutral"
                  href={`${base}/procedures`}
                  actions={medicalActions("procedures", [
                    {
                      href: `/procedures/new?residentId=${resident.id}`,
                      label: t.residents.sections.logProcedure,
                    },
                  ])}
                />
              )}
              {showTile["blood-tests"] && (
                <StatCard
                  title={t.residents.hub.bloodTests}
                  icon={SECTION_ICONS["blood-tests"]}
                  value={`${bloodTests.count}`}
                  detail={`${
                    latestBloodTest
                      ? t.residents.hub.bloodTestsLast(
                          formatDate(latestBloodTest.date, locale),
                        )
                      : t.residents.hub.bloodTestsNone
                  } · ${t.residents.hub.bloodTestsEvery(resident.blood_test_interval_months)}`}
                  chip={bloodTests.status ? <BloodChip status={bloodTests.status} t={t} locale={locale} /> : undefined}
                  tone="neutral"
                  href={`${base}/blood-tests`}
                />
              )}
              {showTimeline && (
                <StatCard
                  title={t.residents.timeline.tile}
                  icon={History}
                  value={t.residents.timeline.tileDetail}
                  tone="neutral"
                  href={`${base}/timeline`}
                />
              )}
            </div>
          </section>
        )}
        {mentionedIn}
      </div>
    </main>
  );
}
