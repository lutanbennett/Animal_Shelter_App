import type { createClient } from "@/lib/supabase/server";
import type { ProcedureTypeRow } from "./ProcedureTypesTable";

/** The list as both its settings page and Medical settings (#mrhub t6) read it. */
export async function loadProcedureTypes(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [typesResult, proceduresResult] = await Promise.all([
    supabase
      .from("procedure_types")
      .select("id, name, labels")
      .order("name")
      .returns<Pick<ProcedureTypeRow, "id" | "name" | "labels">[]>(),
    // One row per procedure is cheap at shelter scale and gives the
    // reference counts that gate the delete buttons.
    supabase
      .from("procedures")
      .select("procedure_type_id")
      .returns<{ procedure_type_id: string }[]>(),
  ]);

  const counts = new Map<string, number>();
  for (const row of proceduresResult.data ?? []) {
    counts.set(row.procedure_type_id, (counts.get(row.procedure_type_id) ?? 0) + 1);
  }
  const procedureTypes: ProcedureTypeRow[] = (typesResult.data ?? []).map(
    (type) => ({ ...type, procedure_count: counts.get(type.id) ?? 0 }),
  );

  return { procedureTypes, typesError: typesResult.error?.message ?? null, usageError: proceduresResult.error?.message ?? null };
}
