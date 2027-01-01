"use server";

import { dbRefusal } from "@/lib/db-refusal";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { checkBloodTest } from "@/lib/medical/blood-test-form";
import { panelOf, readCbcRows } from "@/lib/medical/cbc";

// PI FAILOVER (D): the one write on this page goes through runWriteAction()
// (docs/decisions/2026-11-01-write-paths-tail-a.md). A second write added here goes through it too.
export type BloodTestFormState = ActionResult<{ bloodTestId: string; date: string; valuesFailed?: boolean }> | undefined;

export async function createBloodTest(
  _state: BloodTestFormState,
  formData: FormData,
): Promise<ActionResult<{ bloodTestId: string; date: string; valuesFailed?: boolean }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const messages: WriteMessages = {
    somethingWentWrong: t.common.somethingWentWrong,
    saveUnknown: t.common.saveUnknown,
    reloadToSave: t.common.reloadToSave,
  };
  return runWriteAction<{ bloodTestId: string; date: string; valuesFailed?: boolean }>(
    "bloodTests.create",
    messages,
    { id: writeRequestIdFrom(formData), action: "bloodTests.create", db: supabase },
    async () => {
  if (!can(await loadPermissions(), "medical.blood_tests")) return { ok: false, error: t.common.notAllowed };
  const residentId = formData.get("residentId");
  const clinicVisitId = formData.get("clinicVisitId");
  const bloodTestTypeId = formData.get("bloodTestTypeId");
  const date = formData.get("date");
  const results = formData.get("results");

  const checked = checkBloodTest({ residentId, bloodTestTypeId, date }, new Date());
  if (!checked.ok) return { ok: false, error: t.bloodTests.errors[checked.key] };

  // The values are judged before anything is written: there is no transaction across the two inserts.
  const { data: type } = await supabase
    .from("blood_test_types")
    .select("name")
    .eq("id", checked.bloodTestTypeId)
    .limit(1)
    .returns<{ name: string }[]>();
  const panel = panelOf(type?.[0]?.name ?? "");
  const values = panel
    ? readCbcRows((name) => formData.get(name), panel)
    : ({ ok: true, rows: [] } as const);
  if (!values.ok) return { ok: false, error: t.bloodTests.cbc.errors[values.key](values.line) };

  const { data, error } = await supabase
    .from("blood_tests")
    .insert({
      resident_id: checked.residentId,
      blood_test_type_id: checked.bloodTestTypeId,
      clinic_visit_id:
        typeof clinicVisitId === "string" && clinicVisitId
          ? clinicVisitId
          : null,
      date: checked.date,
      results: typeof results === "string" && results ? results : null,
    })
    .select("id, date")
    .limit(1)
    .returns<{ id: string; date: string }[]>();

  if (error) return dbRefusal("bloodTests.create", error, t);

  const row = data?.[0];
  if (!row) {
    return { ok: false, error: t.bloodTests.errors.saveFailed };
  }

  if (values.rows.length > 0) {
    const { error: valuesError } = await supabase
      .from("blood_test_values")
      .insert(values.rows.map((v) => ({ ...v, blood_test_id: row.id, value_source: "typed" })));
    // The test is saved by now (and only an Admin can delete it), so it is reported as saved, with the values as not.
    if (valuesError) {
      console.error("[bloodTests.create] values", valuesError);
      return { ok: true, bloodTestId: row.id, date: row.date, valuesFailed: true };
    }
  }

  return { ok: true, bloodTestId: row.id, date: row.date };
    },
  );
}
