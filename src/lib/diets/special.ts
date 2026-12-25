import type { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/format";
import type { Locale } from "@/lib/i18n/locales";
import { labelOr, type Labels } from "@/lib/i18n/labels";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type SpecialDietRow = {
  resident_id: string;
  diet_id: string;
};

/**
 * Residents on a special diet, as resident id → the names of their current
 * non-standard diets. "Current" is the hub's rule: start_date on or before
 * today at the shelter, end_date unset or on or after it. "Special" is a
 * current diet whose diet is not the standard (diets.is_standard, 0239).
 *
 * With no standard flagged (0087 allows zero) nobody is special: the
 * alternative, every resident with a diet marked, would bury the cards in
 * markers that mean nothing. Settings → Diets says so instead.
 *
 * `residentIds` narrows the read to one enclosure's residents; omit it for
 * the whole shelter. A role RLS keeps out of resident_diets gets an empty
 * map, not an error.
 */
export async function loadSpecialDiets(
  supabase: Supabase,
  residentIds: string[] | undefined,
  /** The names come back in this language where they have one (0166). */
  locale: Locale,
): Promise<Map<string, string[]>> {
  const special = new Map<string, string[]>();
  if (residentIds && residentIds.length === 0) return special;

  // Diets (recipes, 0239) are readable by whoever can see a resident's diet.
  const { data: types, error: typesError } = await supabase
    .from("diets")
    .select("id, name, labels, is_standard")
    .returns<{ id: string; name: string; labels: Labels; is_standard: boolean }[]>();
  if (typesError) throw new Error(typesError.message);
  if (!types?.some((t) => t.is_standard)) return special;
  const nameOf = new Map(
    types.filter((t) => !t.is_standard).map((t) => [t.id, labelOr(t.labels, "name", locale, t.name)]),
  );

  const today = todayIso();
  let query = supabase
    .from("resident_diets")
    .select("resident_id, diet_id")
    .in("diet_id", [...nameOf.keys()])
    .lte("start_date", today)
    .or(`end_date.is.null,end_date.gte.${today}`);
  if (residentIds) query = query.in("resident_id", residentIds);

  const { data, error: dietsError } = await query.returns<SpecialDietRow[]>();
  if (dietsError) throw new Error(dietsError.message);
  for (const row of data ?? []) {
    const name = nameOf.get(row.diet_id);
    if (!name) continue;
    const names = special.get(row.resident_id) ?? [];
    if (!names.includes(name)) names.push(name);
    special.set(row.resident_id, names);
  }
  return special;
}
