import type { Labels } from "@/lib/i18n/labels";
import type { createClient } from "@/lib/supabase/server";
import { isCountUnit } from "@/lib/unit-list";
import { formatAmount, dayAmount, type DietServings } from "@/lib/diets/servings";
import { groupConversions, CONVERSION_COLUMNS, type ConversionRow, type UnitConversion } from "@/lib/units";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Settings → Diets, the recipe book: one ingredient (a diet_types row) with the units it can be measured in. */
export type BookIngredient = {
  id: string;
  name: string;
  labels: Labels;
  /** Its own stock unit (g, ml, can…). */
  unit: string;
  notes: string | null;
  /** Other ways to measure it (item_unit_conversions): cup, kg, bag… */
  conversions: UnitConversion[];
};

export type BookLine = {
  ingredientId: string;
  /** Null: the amounts are in the ingredient's own unit. */
  servingUnit: string | null;
  /** The amount in ONE serving (0250). */
  qtyPerServing: number;
};

export type BookRecipe = {
  id: string;
  name: string;
  labels: Labels;
  notes: string | null;
  isStandard: boolean;
  /** Servings a small, medium and large dog gets in a day. */
  servings: DietServings;
  lines: BookLine[];
  /** Residents on it today. */
  residentsNow: number;
  /** Every resident_diets row ever written for it — any at all blocks delete. */
  records: number;
};

export type RecipeBook = {
  ingredients: BookIngredient[];
  recipes: BookRecipe[];
  /** Resident records that reach each ingredient through a diet that uses it. */
  recordsByIngredient: Map<string, number>;
  error: string | null;
};

type TypeRow = { id: string; name: string; labels: Labels; unit: string; notes: string | null };
type DietRow = {
  id: string;
  name: string;
  labels: Labels;
  notes: string | null;
  is_standard: boolean;
  servings_small: number | string;
  servings_medium: number | string;
  servings_large: number | string;
};
type LineRow = {
  diet_id: string;
  diet_type_id: string;
  serving_unit: string | null;
  qty_per_serving: number | string | null;
};
/** diet_usage() (0340): counts per diet, never which residents. Settings → Diets asks diets.settings, which does not read resident_diets. */
type UsageRow = { diet_id: string; residents_now: number; records: number };

/** Everything the four recipe-book screens draw, in one round of reads. */
export async function loadRecipeBook(supabase: Supabase): Promise<RecipeBook> {
  const [types, diets, lines, usage, conversions] = await Promise.all([
    supabase.from("diet_types").select("id, name, labels, unit, notes").order("name").returns<TypeRow[]>(),
    supabase.from("diets").select("id, name, labels, notes, is_standard, servings_small, servings_medium, servings_large").order("name").returns<DietRow[]>(),
    supabase
      .from("diet_ingredients")
      .select("diet_id, diet_type_id, serving_unit, qty_per_serving")
      .returns<LineRow[]>(),
    supabase.rpc("diet_usage"),
    supabase
      .from("item_unit_conversions")
      .select(CONVERSION_COLUMNS)
      .not("diet_type_id", "is", null)
      .returns<ConversionRow[]>(),
  ]);

  const records = new Map<string, number>();
  const current = new Map<string, number>();
  for (const row of (usage.data ?? []) as UsageRow[]) {
    records.set(row.diet_id, Number(row.records));
    current.set(row.diet_id, Number(row.residents_now));
  }

  const byIngredient = groupConversions(conversions.data ?? []);
  const recordsByIngredient = new Map<string, number>();
  for (const line of lines.data ?? []) {
    recordsByIngredient.set(line.diet_type_id, (recordsByIngredient.get(line.diet_type_id) ?? 0) + (records.get(line.diet_id) ?? 0));
  }

  return {
    ingredients: (types.data ?? []).map((type) => ({
      id: type.id,
      name: type.name,
      labels: type.labels,
      unit: type.unit,
      notes: type.notes,
      conversions: byIngredient[type.id] ?? [],
    })),
    recipes: (diets.data ?? []).map((diet) => ({
      id: diet.id,
      name: diet.name,
      labels: diet.labels,
      notes: diet.notes,
      isStandard: diet.is_standard,
      servings: { small: Number(diet.servings_small), medium: Number(diet.servings_medium), large: Number(diet.servings_large) },
      residentsNow: current.get(diet.id) ?? 0,
      records: records.get(diet.id) ?? 0,
      lines: (lines.data ?? [])
        .filter((line) => line.diet_id === diet.id)
        .map((line) => ({
          ingredientId: line.diet_type_id,
          servingUnit: line.serving_unit,
          qtyPerServing: Number(line.qty_per_serving ?? 0),
        })),
    })),
    recordsByIngredient,
    error: await dbErrorTextOrNull("diets.recipe-book", types.error ?? diets.error ?? lines.error ?? usage.error),
  };
}

export type Size = "small" | "medium" | "large";
export const SIZES: Size[] = ["small", "medium", "large"];

/** "cup" becomes "cups" for any amount but 1; short symbols (g, ml) and phrases are left alone. */
export function pluralUnit(unit: string, qty: number): string {
  return qty !== 1 && /^[a-z]{3,}$/.test(unit) && !unit.endsWith("s") ? `${unit}s` : unit;
}

/** The unit word for an amount: "cups", "can", "g". `ownLabel` is the translated label of the ingredient's own unit. */
export function unitText(qty: number, servingUnit: string | null, ownLabel: string): string {
  const unit = servingUnit ? pluralUnit(servingUnit, qty) : ownLabel.replace("(s)", qty === 1 ? "" : "s");
  // "each" counts things: Egg 1.5, not "1.5 each Egg" (2026-10-23, docs/decisions/2026-10-23-units-of-measure-app.md).
  return isCountUnit(unit) ? "" : unit;
}

/** "1.5 cups", "200 g". */
export function amountText(qty: number, servingUnit: string | null, ownLabel: string): string {
  return `${formatAmount(qty)} ${unitText(qty, servingUnit, ownLabel)}`.trim();
}

/**
 * One size's total across a recipe, grouped by what the lines are measured in, so a recipe of
 * 1 cup + 1.5 cups + 1.5 cups reads "4 cups" and a mixed one reads "3 cups + 200 g".
 * Amounts in different units are never added together.
 */
export function totalText(
  lines: BookLine[],
  servings: DietServings,
  size: Size,
  ingredientUnit: (ingredientId: string) => string,
  ownLabel: (unit: string) => string,
): string | null {
  const totals = new Map<string, { servingUnit: string | null; own: string; qty: number }>();
  for (const line of lines) {
    const own = ingredientUnit(line.ingredientId);
    const key = line.servingUnit ?? `\u0000${own}`;
    const entry = totals.get(key) ?? { servingUnit: line.servingUnit, own, qty: 0 };
    entry.qty += dayAmount(line.qtyPerServing, servings, size === "small" ? "Small" : size === "large" ? "Large" : "Medium");
    totals.set(key, entry);
  }
  if (totals.size === 0) return null;
  return [...totals.values()]
    .map((entry) => amountText(Math.round(entry.qty * 1000) / 1000, entry.servingUnit, ownLabel(entry.own)))
    .join(" + ");
}
