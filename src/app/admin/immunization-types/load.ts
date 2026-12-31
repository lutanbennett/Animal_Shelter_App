import type { createClient } from "@/lib/supabase/server";
import type { ImmunizationTypeRow } from "./ImmunizationTypesTable";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The list as both its settings page and Medical settings (#mrhub t6) read it. */
export async function loadImmunizationTypes(supabase: Awaited<ReturnType<typeof createClient>>) {
  // cost is numeric(12, 2); PostgREST normally sends a JSON number but can
  // send a string, so it is normalised once here.
  const { data, error } = await supabase
    .from("immunization_types")
    .select("id, name, labels, is_mandatory, interval_months, cost, stock_on_hand")
    .order("name")
    .returns<(Omit<ImmunizationTypeRow, "cost" | "stock_on_hand"> & {
      cost: number | string | null;
      stock_on_hand: number | string | null;
    })[]>();

  const immunizationTypes: ImmunizationTypeRow[] = (data ?? []).map((row) => ({
    ...row,
    cost: row.cost == null ? null : Number(row.cost),
    stock_on_hand: row.stock_on_hand == null ? null : Number(row.stock_on_hand),
  }));

  return { immunizationTypes, error: await dbErrorTextOrNull("admin.immunization-types.load", error) };
}
