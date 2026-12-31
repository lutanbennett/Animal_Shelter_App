import type { createClient } from "@/lib/supabase/server";
import type { BloodTestTypeRow } from "./BloodTestTypesTable";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The list as both its settings page and Medical settings (#mrhub t6) read it. */
export async function loadBloodTestTypes(supabase: Awaited<ReturnType<typeof createClient>>) {
  // The counts gate the delete buttons; the database counts them, so no blood tests row is sent.
  const typesResult = await supabase
    .from("blood_test_types")
    .select("id, name, labels, blood_tests(count)")
    .order("name")
    .returns<(Pick<BloodTestTypeRow, "id" | "name" | "labels"> & { blood_tests: { count: number }[] })[]>();

  const bloodTestTypes: BloodTestTypeRow[] = (typesResult.data ?? []).map(({ blood_tests: used, ...type }) => ({ ...type, blood_test_count: used[0]?.count ?? 0 }));

  return { bloodTestTypes, typesError: await dbErrorTextOrNull("admin.blood-test-types.load", typesResult.error), usageError: await dbErrorTextOrNull("admin.blood-test-types.load", typesResult.error) };
}
