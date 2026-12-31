import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can } from "@/lib/permissions/can";
import { BloodTestList, type BloodTestRow } from "@/components/BloodTestList";
import { BloodTrends } from "@/components/BloodTrends";
import type { BloodTestValueRow } from "@/components/BloodTestValues";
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

  const testIds = (tests ?? []).map((row) => row.id);
  const { data: attachmentRows } =
    testIds.length > 0
      ? await supabase
          .from("attachments")
          .select("id, owner_id, drive_file_id, file_name")
          .eq("owner_type", "blood_test")
          .in("owner_id", testIds)
          .order("uploaded_at", { ascending: true })
          .returns<
            { id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]
          >()
      : { data: [] };

  // Files held while Drive is disconnected (#emhld): a count from a function that asks each record's own card, never the held rows.
  // Held files only exist while storage is not working, so nothing is asked otherwise.
  const { usable: storageOk, unknown: storageUnknown } = await photoStorage();
  const waitingCounts = await heldPagesByBill(testIds, storageOk && !storageUnknown, async (rid) => (await supabase.rpc("record_files_waiting", { p_owner_type: "blood_test", p_owner_id: rid })).data as number | null);

  const { data: valueRows } =
    testIds.length > 0
      ? await supabase
          .from("blood_test_values")
          .select("blood_test_id, analyte, printed_name, value, qualifier, value_text, unit, range_low, range_high, range_text")
          .in("blood_test_id", testIds)
          .order("created_at", { ascending: true })
          .returns<(BloodTestValueRow & { blood_test_id: string })[]>()
      : { data: [] };

  const bloodTests: BloodTestRow[] = (tests ?? []).map((row) => ({
    id: row.id,
    date: row.date,
    results: row.results,
    blood_test_types: row.blood_test_types && { name: labelOr(row.blood_test_types.labels, "name", locale, row.blood_test_types.name) },
    clinic_visits: row.clinic_visits,
    filesWaiting: waitingCounts.get(row.id) ?? 0,
    values: (valueRows ?? []).filter((v) => v.blood_test_id === row.id),
    attachments: (attachmentRows ?? [])
      .filter((a) => a.owner_id === row.id)
      .map((a) => ({ id: a.id, drive_file_id: a.drive_file_id, file_name: a.file_name })),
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
      <BloodTrends tests={tests ?? []} values={valueRows ?? []} />
      <BloodTestList
        residentId={id}
        bloodTests={bloodTests}
        readOnly={isDeceased}
        canManage={can(perms, "medical.blood_tests")}
      />
    </div>
  );
}
