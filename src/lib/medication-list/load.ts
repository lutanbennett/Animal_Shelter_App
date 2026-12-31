import type { createClient } from "@/lib/supabase/server";
import { labelIn, labelOr, type Labels, labelsAs } from "@/lib/i18n/labels";
import { todayIso } from "@/lib/format";
import { loadPlaceOrder } from "@/lib/enclosures/order";
import { allRowsResult } from "@/lib/bills/export";
import { doseDueState, type DueSchedule } from "./due";
import { SCHEDULE_COLUMNS } from "@/lib/prescriptions/schedule";
import { ROUND_KEYS, type RoundKey } from "@/lib/rounds/suggest";
import type { Locale } from "@/lib/i18n/locales";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type PrescriptionRow = DueSchedule & {
  id: string;
  resident_id: string;
  medication_id: string;
  dose_quantity: number | string | null;
  start_date: string;
  end_date: string | null;
  notes: string | null;
};

type MedicationRow = { id: string; name: string; labels: Labels; dose_unit: string; label_drive_file_id: string | null };

/** A row of `medication_list_residents` (0136): who a resident is and where it lives. */
type PlacementRow = {
  id: string;
  name: string;
  thai_name: string | null;
  profile_photo_drive_file_id: string | null;
  current_status: string | null;
  enclosure_id: string | null;
  enclosure_name: string | null;
  labels: Labels;
  zone_name: string | null;
  zone_colour: string | null;
};

/**
 * Why a prescription is on the list for the chosen round: it holds that round, it is as needed
 * (no round by design, shown in every round), or it has no round ticked (0138's `none`: shown and
 * flagged, never dropped — decisions/2026-10-04-medication-rounds.md).
 */
export type MedicationPlace = "round" | "asNeeded" | "noRound";

export type ListedMedication = {
  prescriptionId: string;
  medicationId: string;
  place: MedicationPlace;
  /** Every round the prescription is given in, in day order. */
  rounds: RoundKey[];
  name: string;
  doseUnit: string;
  /** The amount for the round being shown (its own, else the prescription's); null when none is recorded. */
  quantity: number | null;
  /** The days as stored, for the "how often" wording; the start date resolves a weekday or day left unset. */
  schedule: DueSchedule;
  startDate: string;
  /** The prescription's free-text note: where an extra dose outside the four rounds is written. */
  notes: string | null;
  labelFileId: string | null;
  /** The course ends today, so this is the last dose — worth saying. */
  lastDay: boolean;
};

export type ListedResident = {
  id: string;
  name: string;
  thaiName: string | null;
  photoFileId: string | null;
  medications: ListedMedication[];
};

export type EnclosureGroup = {
  /** Display names; the page picks the language. */
  enclosure: { name: string; labels: Labels };
  residents: ListedResident[];
};

export type ZoneGroup = {
  zone: { name: string; labels: Labels; colour: string | null };
  enclosures: EnclosureGroup[];
};

export type ApartResident = ListedResident & {
  /** Hospitalised, Fostered, Outreach — or null: no enclosure on record. */
  status: string | null;
};

export type MedicationList = {
  today: string;
  round: RoundKey;
  zones: ZoneGroup[];
  /** In hospital, fostered, out in the community: listed apart (decisions/2026-10-03-medication-list.md). */
  apart: ApartResident[];
  error: string | null;
};

/** 2 before 10, "Kennel 2" before "Kennel 10": walking order is not alphabetical order. */
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * §14 of docs/roles-and-permissions.md: every resident with a prescription
 * current today, grouped by zone then enclosure. One read of prescriptions
 * and one of where residents live — no new table, no new column.
 *
 * "Current today" is the hub's rule (start on or before today at the
 * shelter, end unset or on or after it), then narrowed to the prescriptions
 * whose dose actually falls today (doseDueState) — an every-other-day
 * tablet is on the list on its day only. As-needed prescriptions have no day
 * to fall on and stay on the list.
 *
 * Reads three views and a few lists, never the tables behind them, so a login that holds only
 * medical.prescriptions Read (the Head of Medical) gets exactly what the list shows and no price,
 * stock level, breed, bio or note (0136; decisions/2026-10-04-medical-role.md). Prescriptions
 * are read as a table, under their own policies; medicine and resident come through
 * `medication_list_medications` and `medication_list_residents`.
 *
 * Read-only by construction: nothing here, or on the page, writes.
 */
export async function loadMedicationList(
  supabase: Supabase,
  round: RoundKey,
  /** Medicine and frequency names come back in this language where they have it (0166). */
  locale: Locale,
): Promise<MedicationList> {
  const today = todayIso();

  const [prescriptions, medications, placements, roundRows, order] = await Promise.all([
    allRowsResult<PrescriptionRow>((from, to) =>
      supabase
        .from("prescriptions")
        .select(`id, resident_id, medication_id, dose_quantity, start_date, end_date, notes, ${SCHEDULE_COLUMNS}`)
        .is("archived_at", null)
        .lte("start_date", today)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .order("id")
        .range(from, to),
    ),
    allRowsResult<MedicationRow>((from, to) =>
      supabase
        .from("medication_list_medications")
        .select("id, name, dose_unit, label_drive_file_id, labels")
        .order("id")
        .range(from, to),
    ),
    allRowsResult<PlacementRow>((from, to) =>
      supabase
        .from("medication_list_residents")
        .select(
          "id, name, thai_name, profile_photo_drive_file_id, current_status, enclosure_id, enclosure_name, labels, zone_name, zone_colour",
        )
        .order("id")
        .range(from, to),
    ),
    // Read as the rounds table and its join table (0137/0138): visible exactly when the prescription is.
    allRowsResult<{
      prescription_id: string;
      dose_quantity: number | string | null;
      rounds: { key: string } | { key: string }[] | null;
    }>((from, to) =>
      supabase
        .from("prescription_rounds")
        .select("prescription_id, dose_quantity, rounds(key)")
        .order("prescription_id")
        .order("round_id")
        .range(from, to),
    ),
    // The shelter's order of zones and enclosures (Settings), for the groups below.
    loadPlaceOrder(supabase),
  ]);

  const error =
    await dbErrorTextOrNull("medication-list.load", prescriptions.error ?? medications.error ?? placements.error ?? roundRows.error);
  if (error) return { today, round, zones: [], apart: [], error };

  // The rounds each prescription is given in, with the amount ticked for each (null = the prescription's own).
  const roundsOf = new Map<string, Map<string, number | null>>();
  for (const row of roundRows.data ?? []) {
    const joined = Array.isArray(row.rounds) ? row.rounds : row.rounds ? [row.rounds] : [];
    const map = roundsOf.get(row.prescription_id) ?? new Map<string, number | null>();
    const amount = row.dose_quantity == null ? null : Number(row.dose_quantity);
    for (const j of joined) map.set(j.key, amount != null && Number.isFinite(amount) ? amount : null);
    roundsOf.set(row.prescription_id, map);
  }

  const placeOf = new Map((placements.data ?? []).map((p) => [p.id, p]));
  const medicationOf = new Map((medications.data ?? []).map((m) => [m.id, m]));

  // Group the prescriptions that fall today by resident.
  const byResident = new Map<string, ListedResident>();
  for (const rx of prescriptions.data ?? []) {
    const medication = medicationOf.get(rx.medication_id);
    const who = placeOf.get(rx.resident_id);
    if (!medication || !who) continue;
    const due = doseDueState(rx.start_date, rx, today);
    if (due === "notToday") continue;
    const held = roundsOf.get(rx.id) ?? new Map<string, number | null>();
    const rounds = ROUND_KEYS.filter((k) => held.has(k));
    // As needed has no round by design; anything else with none is flagged, not hidden.
    const place: MedicationPlace =
      due === "asNeeded" ? "asNeeded" : rounds.length === 0 ? "noRound" : "round";
    if (place === "round" && !rounds.includes(round)) continue;
    // The amount for the round being shown: its own, else the prescription's (as the forecast does, 0284).
    const own = held.get(round) ?? null;
    const quantity = own ?? (rx.dose_quantity == null ? null : Number(rx.dose_quantity));
    const resident =
      byResident.get(rx.resident_id) ??
      {
        id: rx.resident_id,
        name: who.name,
        thaiName: who.thai_name,
        photoFileId: who.profile_photo_drive_file_id,
        medications: [],
      };
    resident.medications.push({
      prescriptionId: rx.id,
      medicationId: rx.medication_id,
      place,
      rounds,
      name: labelOr(medication.labels, "name", locale, medication.name),
      doseUnit: medication.dose_unit,
      quantity: quantity != null && Number.isFinite(quantity) ? quantity : null,
      schedule: rx,
      startDate: rx.start_date,
      notes: rx.notes,
      labelFileId: medication.label_drive_file_id,
      lastDay: rx.end_date === today,
    });
    byResident.set(rx.resident_id, resident);
  }

  const zones = new Map<string, { group: ZoneGroup; enclosures: Map<string, EnclosureGroup> }>();
  const apart: ApartResident[] = [];
  const enclosureIdOf = new Map<EnclosureGroup, string | null>();

  for (const resident of byResident.values()) {
    resident.medications.sort((a, b) => natural.compare(a.name, b.name));
    const place = placeOf.get(resident.id);
    const status = place?.current_status ?? null;

    // Gone for good: nothing to give. (resident_current_state names them.)
    if (status === "Deceased" || status === "Adopted") continue;

    if (!place || !place.enclosure_name || !place.zone_name || status !== "Resident") {
      apart.push({ ...resident, status });
      continue;
    }

    let zone = zones.get(place.zone_name);
    if (!zone) {
      zone = {
        group: { zone: { name: place.zone_name, labels: labelsAs(place.labels, "zone_name"), colour: place.zone_colour }, enclosures: [] },
        enclosures: new Map(),
      };
      zones.set(place.zone_name, zone);
    }
    const key = place.enclosure_id ?? place.enclosure_name;
    let enclosure = zone.enclosures.get(key);
    if (!enclosure) {
      enclosure = {
        enclosure: { name: place.enclosure_name, labels: labelsAs(place.labels, "enclosure_name") },
        residents: [],
      };
      zone.enclosures.set(key, enclosure);
      zone.group.enclosures.push(enclosure);
      enclosureIdOf.set(enclosure, place.enclosure_id);
    }
    enclosure.residents.push(resident);
  }

  const zoneGroups = [...zones.values()]
    .map(({ group }) => group)
    .sort((a, b) => order.compareZones(a.zone.name, b.zone.name));
  for (const zone of zoneGroups) {
    zone.enclosures.sort((a, b) =>
      order.compareEnclosures(
        { id: enclosureIdOf.get(a), name: a.enclosure.name },
        { id: enclosureIdOf.get(b), name: b.enclosure.name },
      ),
    );
    for (const enclosure of zone.enclosures) {
      enclosure.residents.sort((a, b) => natural.compare(a.name, b.name));
    }
  }
  apart.sort((a, b) => natural.compare(a.name, b.name));

  return { today, round, zones: zoneGroups, apart, error: null };
}
