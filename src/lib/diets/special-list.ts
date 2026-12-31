import type { createClient } from "@/lib/supabase/server";
import { labelIn, type Labels, labelsAs } from "@/lib/i18n/labels";
import { todayIso } from "@/lib/format";
import { allRowsResult } from "@/lib/bills/export";
import { loadPlaceOrder } from "@/lib/enclosures/order";
import { roundsFor, type RoundKey } from "@/lib/rounds/suggest";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** A row of `special_diet_list` (0140, one per ingredient since 0242). */
type Row = {
  resident_diet_id: string;
  resident_id: string;
  name: string;
  thai_name: string | null;
  profile_photo_drive_file_id: string | null;
  current_status: string | null;
  enclosure_id: string | null;
  enclosure_name: string | null;
  labels: Labels;
  zone_name: string | null;
  zone_colour: string | null;
  diet_type_id: string;
  diet_name: string;
  diet_unit: string;
  meals_per_day: number | null;
  daily_quantity: number | string | null;
  notes: string | null;
  round_keys: string[] | null;
  ingredient_name: string;
};

export type DietIngredient = {
  name: string;
  labels: Labels;
  unit: string;
  dailyQuantity: number | null;
};

export type SpecialDiet = {
  residentDietId: string;
  name: string;
  /** Display only (0166); the page picks the language. */
  labels: Labels;
  mealsPerDay: number | null;
  /** The recipe's ingredients, each the whole day's amount at this resident's size times their portion. */
  ingredients: DietIngredient[];
  /** Where the diet is given, in day order; empty when no meal is ticked. */
  rounds: RoundKey[];
  notes: string | null;
};

export type DietResident = {
  id: string;
  name: string;
  thaiName: string | null;
  photoFileId: string | null;
  status: string | null;
  diets: SpecialDiet[];
};

export type DietEnclosure = {
  enclosure: { name: string; labels: Labels };
  residents: DietResident[];
};

export type DietZone = {
  zone: { name: string; labels: Labels; colour: string | null };
  enclosures: DietEnclosure[];
};

export type SpecialDietList = {
  today: string;
  round: RoundKey;
  zones: DietZone[];
  /** In hospital, fostered, outreach, or with no enclosure on record. */
  apart: DietResident[];
  /** Current animals with no current diet at all: on no meal list, shown at the top (#intkb t3). */
  noDiet: Pick<DietResident, "id" | "name" | "photoFileId" | "status">[];
  error: string | null;
};

const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * Feed Special Diets (docs/decisions/2026-10-04-medical-jobs-app.md): every current diet that
 * is not the standard one (`diets.is_standard = false`; recipes since 0242), by zone then
 * enclosure, for one meal. One read of `special_diet_list`, never `diet_types` or `residents`:
 * the view is what the Head of Medical may see (no cost, stock or reorder column).
 *
 * A diet is shown in the chosen meal when it holds that round. One with no round ticked is shown
 * in every meal and flagged, never dropped (the medication list's rule). Deceased and Adopted are
 * dropped here, as the medication list does, so the list rule lives in one place. Read-only by
 * construction: nothing is recorded as fed.
 */
export async function loadSpecialDiets(supabase: Supabase, round: RoundKey): Promise<SpecialDietList> {
  const today = todayIso();
  const [{ data, error }, order] = await Promise.all([
    supabase
      .from("special_diet_list")
      .select(
        "resident_diet_id, resident_id, name, thai_name, profile_photo_drive_file_id, current_status, enclosure_id, enclosure_name, labels, zone_name, zone_colour, diet_type_id, diet_name, diet_unit, meals_per_day, daily_quantity, notes, round_keys, ingredient_name",
      )
      .returns<Row[]>(),
    // The shelter's order of zones and enclosures (Settings), for the groups below.
    loadPlaceOrder(supabase),
  ]);
  if (error) return { today, round, zones: [], apart: [], noDiet: [], error: await dbErrorText("diets.special-list", error) };

  const foodRounds = roundsFor("food");
  const byResident = new Map<string, { row: Row; resident: DietResident }>();
  for (const row of data ?? []) {
    if (row.current_status === "Deceased" || row.current_status === "Adopted") continue;
    const held = new Set(row.round_keys ?? []);
    const rounds = foodRounds.filter((k) => held.has(k));
    if (rounds.length > 0 && !rounds.includes(round)) continue;
    const quantity = row.daily_quantity == null ? null : Number(row.daily_quantity);
    const entry =
      byResident.get(row.resident_id) ??
      {
        row,
        resident: {
          id: row.resident_id,
          name: row.name,
          thaiName: row.thai_name,
          photoFileId: row.profile_photo_drive_file_id,
          status: row.current_status,
          diets: [],
        },
      };
    const ingredient: DietIngredient = {
      name: row.ingredient_name,
      labels: labelsAs(row.labels, "ingredient_name"),
      unit: row.diet_unit,
      dailyQuantity: quantity != null && Number.isFinite(quantity) ? quantity : null,
    };
    const existing = entry.resident.diets.find((x) => x.residentDietId === row.resident_diet_id);
    if (existing) existing.ingredients.push(ingredient);
    else
      entry.resident.diets.push({
        residentDietId: row.resident_diet_id,
        name: row.diet_name,
        labels: labelsAs(row.labels, "diet_name"),
        mealsPerDay: row.meals_per_day,
        ingredients: [ingredient],
        rounds,
        notes: row.notes?.trim() || null,
      });
    byResident.set(row.resident_id, entry);
  }

  const zones = new Map<string, DietZone>();
  const apart: DietResident[] = [];
  const enclosureIdOf = new Map<DietZone["enclosures"][number], string | null>();
  for (const { row, resident } of byResident.values()) {
    resident.diets.sort((a, b) => natural.compare(a.name, b.name));
    if (!row.enclosure_name || !row.zone_name || row.current_status !== "Resident") {
      apart.push(resident);
      continue;
    }
    let zone = zones.get(row.zone_name);
    if (!zone) {
      zone = { zone: { name: row.zone_name, labels: labelsAs(row.labels, "zone_name"), colour: row.zone_colour }, enclosures: [] };
      zones.set(row.zone_name, zone);
    }
    let enclosure = zone.enclosures.find((e) => e.enclosure.name === row.enclosure_name);
    if (!enclosure) {
      enclosure = { enclosure: { name: row.enclosure_name, labels: labelsAs(row.labels, "enclosure_name") }, residents: [] };
      zone.enclosures.push(enclosure);
      enclosureIdOf.set(enclosure, row.enclosure_id);
    }
    enclosure.residents.push(resident);
  }

  const zoneGroups = [...zones.values()].sort((a, b) => order.compareZones(a.zone.name, b.zone.name));
  for (const zone of zoneGroups) {
    zone.enclosures.sort((a, b) =>
      order.compareEnclosures(
        { id: enclosureIdOf.get(a), name: a.enclosure.name },
        { id: enclosureIdOf.get(b), name: b.enclosure.name },
      ),
    );
    for (const e of zone.enclosures) e.residents.sort((a, b) => natural.compare(a.name, b.name));
  }
  apart.sort((a, b) => natural.compare(a.name, b.name));
  // Animals with no current diet are on no meal list and in no forecast (no
  // diet row, so not even the medium-size average). Show them rather than
  // leave them out; a missing size needs no handling here (read as medium).
  const [{ data: animals, error: animalsError }, { data: running, error: runningError }] = await Promise.all([
    // A page at a time: the API stops at 1000 rows and a short list looks complete.
    allRowsResult<{ resident_id: string; name: string; current_status: string | null }>((from, to) =>
      supabase
        .from("resident_list_view")
        .select("resident_id, name, current_status")
        .not("current_status", "in", "(Deceased,Adopted)")
        .order("resident_id")
        .range(from, to),
    ),
    allRowsResult<{ resident_id: string }>((from, to) =>
      supabase
        .from("resident_diets")
        .select("resident_id")
        .or(`end_date.is.null,end_date.gte.${today}`)
        .order("id")
        .range(from, to),
    ),
  ]);
  const noDietError = await dbErrorTextOrNull("diets.special-list", animalsError ?? runningError);
  const fed = new Set((running ?? []).map((r) => r.resident_id));
  const noDiet = (animals ?? [])
    .filter((a) => !fed.has(a.resident_id))
    .map((a) => ({ id: a.resident_id, name: a.name, photoFileId: null, status: a.current_status }))
    .sort((a, b) => natural.compare(a.name, b.name));
  return { today, round, zones: zoneGroups, apart, noDiet: noDietError ? [] : noDiet, error: noDietError };
}
