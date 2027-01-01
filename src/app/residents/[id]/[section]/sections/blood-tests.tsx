import { rangeFlag } from "@/lib/medical/cbc";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can } from "@/lib/permissions/can";
import { BloodTestList, type BloodTestRow } from "@/components/BloodTestList";
import { BloodTrends } from "@/components/BloodTrends";
import { ActionLink } from "@/components/ActionLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import type { SectionContext } from "./types";

export async function renderBloodTestsSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, isDeceased, perms, t, locale, supabase } = ctx;
  const { data: tests } = await supabase
    .from("blood_tests")
    .select(
      "id, date, results, blood_test_types(name, labels), clinic_visits(appointment_date, reason)",
    )
    .eq("resident_id", id)
    .order("date", { ascending: false })
    .returns<
      {
        id: string;
        date: string;
        results: string | null;
        blood_test_types: { name: string; labels: Labels } | null;
        clinic_visits: { appointment_date: string; reason: string | null } | null;
      }[]
    >();

  // Only what a closed line shows (#pgfx2 t14, t16): which tests have a file, and how many values are outside their
  // printed range. Each test's values and files are read when it is opened.
  const testIds = (tests ?? []).map((row) => row.id);
  const withFile = new Set<string>();
  const outOfRange = new Map<string, number>();
  const withValues = new Set<string>();
  if (testIds.length > 0) {
    const { data: files } = await supabase.from("attachments").select("owner_id").eq("owner_type", "blood_test").in("owner_id", testIds).returns<{ owner_id: string }[]>();
    for (const f of files ?? []) withFile.add(f.owner_id);
    for (let from = 0; ; from += 1000) {
      const { data: page } = await supabase
        .from("blood_test_values")
        .select("blood_test_id, value, qualifier, range_low, range_high")
        .in("blood_test_id", testIds)
        .order("id")
        .range(from, from + 999)
        .returns<{ blood_test_id: string; value: number | null; qualifier: "<" | ">" | null; range_low: number | null; range_high: number | null }[]>();
      for (const v of page ?? []) {
        withValues.add(v.blood_test_id);
        if (rangeFlag(v, v.range_low, v.range_high)) outOfRange.set(v.blood_test_id, (outOfRange.get(v.blood_test_id) ?? 0) + 1);
      }
      if ((page ?? []).length < 1000) break;
    }
  }

  const bloodTests: BloodTestRow[] = (tests ?? []).map((row) => ({
    id: row.id,
    date: row.date,
    results: row.results,
    blood_test_types: row.blood_test_types && { name: labelOr(row.blood_test_types.labels, "name", locale, row.blood_test_types.name) },
    clinic_visits: row.clinic_visits,
    outOfRange: outOfRange.get(row.id) ?? 0,
    hasFile: withFile.has(row.id),
  }));

  return (
    <div className="flex flex-col gap-4">
      {/* 0320 permits one INSERT on a closed record: a blood test whose result arrived late. The page asks the same activity as createBloodTest. */}
      {can(perms, "medical.blood_tests") && (
        <div className="flex justify-end">
          <ActionLink
            href={`/blood-tests/new?residentId=${id}`}
            label={t.residents.sections.logBloodTest}
            icon={SECTION_ICONS["blood-tests"]}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        </div>
      )}
      {/* #cbcch t5: no gate of its own, the section page has already refused a login that cannot read medical.blood_tests. */}
      {withValues.size > 0 && <BloodTrends residentId={id} tests={(tests ?? []).map((r) => ({ id: r.id, date: r.date }))} />}
      <BloodTestList
        residentId={id}
        bloodTests={bloodTests}
        readOnly={isDeceased}
        canManage={can(perms, "medical.blood_tests")}
      />
    </div>
  );
}
