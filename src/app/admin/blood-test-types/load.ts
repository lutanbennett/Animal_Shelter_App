import type { createClient } from "@/lib/supabase/server";
import type { BloodTestTypeRow } from "./BloodTestTypesTable";

/** The list as both its settings page and Medical settings (#mrhub t6) read it. */
export async function loadBloodTestTypes(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [typesResult, bloodTestsResult] = await Promise.all([
    supabase
      .from("blood_test_types")
      .select("id, name, labels")
      .order("name")
      .returns<Pick<BloodTestTypeRow, "id" | "name" | "labels">[]>(),
    // One row per blood test is cheap at shelter scale and gives the
    // reference counts that gate the delete buttons.
    supabase
      .from("blood_tests")
      .select("blood_test_type_id")
      .returns<{ blood_test_type_id: string }[]>(),
  ]);

  const counts = new Map<string, number>();
  for (const row of bloodTestsResult.data ?? []) {
    counts.set(row.blood_test_type_id, (counts.get(row.blood_test_type_id) ?? 0) + 1);
  }
  const bloodTestTypes: BloodTestTypeRow[] = (typesResult.data ?? []).map(
    (type) => ({ ...type, blood_test_count: counts.get(type.id) ?? 0 }),
  );

  return { bloodTestTypes, typesError: typesResult.error?.message ?? null, usageError: bloodTestsResult.error?.message ?? null };
}
