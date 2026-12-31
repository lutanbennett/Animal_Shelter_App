import type { createClient } from "@/lib/supabase/server";
import type { ProcedureTypeRow } from "./ProcedureTypesTable";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The list as both its settings page and Medical settings (#mrhub t6) read it. */
export async function loadProcedureTypes(supabase: Awaited<ReturnType<typeof createClient>>) {
  // The counts gate the delete buttons; the database counts them, so no procedures row is sent.
  const typesResult = await supabase
    .from("procedure_types")
    .select("id, name, labels, procedures(count)")
    .order("name")
    .returns<(Pick<ProcedureTypeRow, "id" | "name" | "labels"> & { procedures: { count: number }[] })[]>();

  const procedureTypes: ProcedureTypeRow[] = (typesResult.data ?? []).map(({ procedures: used, ...type }) => ({ ...type, procedure_count: used[0]?.count ?? 0 }));

  return { procedureTypes, typesError: await dbErrorTextOrNull("admin.procedure-types.load", typesResult.error), usageError: await dbErrorTextOrNull("admin.procedure-types.load", typesResult.error) };
}
