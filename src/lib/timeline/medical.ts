import type { createClient } from "@/lib/supabase/server";
import { can, type Permissions } from "@/lib/permissions/can";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";
import { SECTION_READS } from "@/lib/residents/section-reads";
import { driveImageUrl } from "@/lib/google/drive-client";
import { rangeFlag } from "@/lib/medical/cbc";
import type { TimelineItem } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The kinds the Medical timeline draws, and the activity each is read under: the SAME activity the kind's own list
 * asks (SECTION_READS, which the section pages and the hub tiles use), so a point shows exactly when its list opens.
 * Scans hang off procedures and are read with them; hospital stays are placement history, read under housing.
 */
export const MEDICAL_KIND_READS = {
  visit: SECTION_READS["clinic-visits"],
  bloodTest: SECTION_READS["blood-tests"],
  procedure: SECTION_READS.procedures,
  scan: SECTION_READS.procedures,
  vaccination: SECTION_READS.immunizations,
  treatment: SECTION_READS.prescriptions,
  diet: SECTION_READS.diet,
  hospital: SECTION_READS.housing,
} as const;

export type MedicalKind = keyof typeof MEDICAL_KIND_READS;

/** The kinds this login may read. The hospital bars alone do not open the timeline: it needs a medical kind. */
export function readableMedicalKinds(perms: Permissions | null): Set<MedicalKind> {
  return new Set(
    (Object.keys(MEDICAL_KIND_READS) as MedicalKind[]).filter((k) => can(perms, MEDICAL_KIND_READS[k], "read")),
  );
}

export function canOpenMedicalTimeline(perms: Permissions | null): boolean {
  const kinds = readableMedicalKinds(perms);
  return [...kinds].some((k) => k !== "hospital");
}

/** Resolves to no rows for a kind the login may not read: the query is never sent. */
function when<T>(show: boolean, query: PromiseLike<{ data: T[] | null }>): PromiseLike<{ data: T[] | null }> {
  return show ? query : Promise.resolve({ data: [] });
}

/**
 * Every medical thing on one resident, newest first. Archived records stay out, filtered the same way each list
 * filters its live rows. A hospital stay is a SendToHospital placement, drawn only where its start is known; a stay
 * with no end is still open.
 */
export async function loadMedicalTimeline(
  supabase: Supabase,
  residentId: string,
  perms: Permissions,
  locale: Locale,
  names: { unknown: string },
): Promise<{ kinds: MedicalKind[]; items: TimelineItem<MedicalKind>[] }> {
  const show = readableMedicalKinds(perms);
  const base = `/residents/${residentId}`;
  const local = (x: { name: string; labels: Labels } | null) => (x ? labelOr(x.labels, "name", locale, x.name) : names.unknown);

  const [visits, tests, procedures, shots, treatments, diets, stays] = await Promise.all([
    when(show.has("visit"), supabase
      .from("clinic_visits")
      .select("id, appointment_date, reason, status")
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .neq("status", "cancelled")
      .returns<{ id: string; appointment_date: string; reason: string | null; status: string }[]>()),
    when(show.has("bloodTest"), supabase
      .from("blood_tests")
      .select("id, date, results, blood_test_types(name, labels)")
      .eq("resident_id", residentId)
      .returns<{ id: string; date: string; results: string | null; blood_test_types: { name: string; labels: Labels } | null }[]>()),
    when(show.has("procedure"), supabase
      .from("procedures")
      .select("id, date, procedure_types(name, labels)")
      .eq("resident_id", residentId)
      .is("archived_at", null)
      .returns<{ id: string; date: string; procedure_types: { name: string; labels: Labels } | null }[]>()),
    when(show.has("vaccination"), supabase
      .from("immunization_records")
      .select("id, date_administered, immunization_types:picker_immunization_types(name, labels)")
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .returns<{ id: string; date_administered: string; immunization_types: { name: string; labels: Labels } | null }[]>()),
    when(show.has("treatment"), supabase
      .from("prescriptions")
      .select("id, start_date, end_date, medication:picker_medications(name, labels)")
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .returns<{ id: string; start_date: string; end_date: string | null; medication: { name: string; labels: Labels } | null }[]>()),
    when(show.has("diet"), supabase
      .from("resident_diets")
      .select("id, start_date, end_date, diet_types:diets(name, labels)")
      .eq("resident_id", residentId)
      .returns<{ id: string; start_date: string | null; end_date: string | null; diet_types: { name: string; labels: Labels } | null }[]>()),
    when(show.has("hospital"), supabase
      .from("placement_history")
      .select("id, start_date, end_date")
      .eq("resident_id", residentId)
      .eq("placement_type", "SendToHospital")
      .returns<{ id: string; start_date: string | null; end_date: string | null }[]>()),
  ]);

  const items: TimelineItem<MedicalKind>[] = [];
  for (const v of visits.data ?? [])
    items.push({ id: `visit-${v.id}`, kind: "visit", date: v.appointment_date.slice(0, 10), label: v.reason ?? "", href: `/clinic-visits/${v.id}` });
  // A blood test's summary (#rtmln t5): the results text saved with it, and its values outside their printed range,
  // read under the same activity as the test itself, exactly as the Blood tests list reads them.
  const testIds = (tests.data ?? []).map((b) => b.id);
  const flags = new Map<string, NonNullable<TimelineItem["flags"]>>();
  const withValues = new Set<string>();
  for (let from = 0; testIds.length > 0; from += 1000) {
    const { data: page } = await supabase
      .from("blood_test_values")
      .select("blood_test_id, analyte, printed_name, value, qualifier, range_low, range_high")
      .in("blood_test_id", testIds)
      .order("id")
      .range(from, from + 999)
      .returns<{ blood_test_id: string; analyte: string; printed_name: string | null; value: number | null; qualifier: "<" | ">" | null; range_low: number | null; range_high: number | null }[]>();
    for (const v of page ?? []) {
      withValues.add(v.blood_test_id);
      const flag = rangeFlag(v, v.range_low, v.range_high);
      if (flag) flags.set(v.blood_test_id, [...(flags.get(v.blood_test_id) ?? []), { analyte: v.analyte, printed: v.printed_name, flag }]);
    }
    if ((page ?? []).length < 1000) break;
  }
  for (const b of tests.data ?? [])
    items.push({
      id: `bt-${b.id}`,
      kind: "bloodTest",
      date: b.date,
      label: local(b.blood_test_types),
      href: `${base}/blood-tests#blood-test-${b.id}`,
      summary: b.results?.trim() || null,
      flags: flags.get(b.id) ?? [],
      hasValues: withValues.has(b.id),
    });
  for (const p of procedures.data ?? [])
    items.push({ id: `pr-${p.id}`, kind: "procedure", date: p.date, label: local(p.procedure_types), href: `${base}/procedures#procedure-${p.id}` });
  for (const s of shots.data ?? [])
    items.push({ id: `im-${s.id}`, kind: "vaccination", date: s.date_administered, label: local(s.immunization_types), href: `${base}/immunizations` });
  for (const r of treatments.data ?? [])
    items.push({ id: `rx-${r.id}`, kind: "treatment", date: r.start_date, label: local(r.medication), href: `/prescriptions/${r.id}` });
  for (const d of diets.data ?? [])
    if (d.start_date)
      items.push({ id: `diet-${d.id}`, kind: "diet", date: d.start_date, end: d.end_date, bar: true, label: local(d.diet_types), href: `/diets/${d.id}` });
  for (const h of stays.data ?? [])
    if (h.start_date)
      items.push({ id: `hosp-${h.id}`, kind: "hospital", date: h.start_date.slice(0, 10), end: h.end_date?.slice(0, 10) ?? null, bar: true, label: "", href: `${base}/housing` });

  // X-rays and scans: the pictures filed on this resident's procedures, each opening the picture itself.
  const procById = new Map((procedures.data ?? []).map((p) => [p.id, p]));
  if (show.has("scan") && procById.size > 0) {
    const { data: files } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name")
      .eq("owner_type", "procedure")
      .in("owner_id", [...procById.keys()])
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
    for (const f of files ?? []) {
      const p = procById.get(f.owner_id);
      if (p) items.push({ id: `scan-${f.id}`, kind: "scan", date: p.date, label: f.file_name ?? local(p.procedure_types), href: driveImageUrl(f.drive_file_id), external: true });
    }
  }

  items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.kind.localeCompare(b.kind)));
  return { kinds: (Object.keys(MEDICAL_KIND_READS) as MedicalKind[]).filter((k) => show.has(k)), items };
}
