import "server-only";
import { addDaysIso, todayIso } from "@/lib/format";
import { DEFAULT_WINDOW } from "@/lib/management/health-schedule";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { readAllRows } from "@/lib/residents/paging";
import { vaccineRows, type Dose, type VaccineType } from "@/lib/residents/vaccine-due";
import { SECTION_READS } from "@/lib/residents/section-reads";
import { RECORD_PARAMS } from "@/lib/residents/sentence-words";
import type { createClient } from "@/lib/supabase/server";

/**
 * #onebx t8: residents found by the records attached to them. Each filter is read ONLY when the login's cards open that
 * record (the activity its section on the resident's page asks); otherwise it is left off and returned in `denied`, to be
 * said. Without that check, row security would return no rows and "never vaccinated" would match every animal.
 */

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Kind = (typeof RECORD_PARAMS)[number];

const READS = {
  vax: SECTION_READS.immunizations,
  blood: SECTION_READS["blood-tests"],
  meds: SECTION_READS.prescriptions,
  kg: SECTION_READS.weight,
  weighed: SECTION_READS.weight,
  visit: SECTION_READS["clinic-visits"],
} as const satisfies Record<Kind, string>;

export type RecordKind = Kind;
export type RecordMatch = { ids: string[]; exclude: boolean };
export type AppliedRecord = { kind: Kind; value: string; name: string | null; labels: Labels };

/** Past this many ids the address of the query is too long, so the others are left out instead. */
const MAX_INCLUDE = 200;

type Row = { resident_id: string };
const ids = (rows: Row[]) => new Set(rows.map((r) => r.resident_id));

/** Which residents a filter names; `negate` when it asks for everyone else. */
async function matching(supabase: Supabase, kind: Kind, value: string): Promise<{ found: Set<string>; negate: boolean }> {
  const today = todayIso();
  const [mode, a = "", b = ""] = value.split(":");
  const horizon = addDaysIso(today, DEFAULT_WINDOW);
  // The Health schedule page's own rows: overdue (new arrivals too) and due within its default window.
  const due = (r: { is_overdue: boolean; next_due_date: string | null }) => r.is_overdue || (mode === "due" && !!r.next_due_date && r.next_due_date <= horizon);

  if (kind === "vax") {
    if (mode === "none") {
      const rows = await readAllRows<Row>((from, to) => {
        let q = supabase.from("immunization_records").select("resident_id").is("archived_at", null);
        if (a) q = q.eq("immunization_type_id", a);
        return q.order("id").range(from, to).returns<Row[]>();
      });
      return { found: ids(rows), negate: true };
    }
    // Not the vaccination_due view: it gives no rows without reference.types (vaccine-due.ts).
    const [types, live, doses] = await Promise.all([
      supabase.from("picker_immunization_types").select("id, is_mandatory, interval_months").returns<VaccineType[]>(),
      readAllRows<Row>((from, to) =>
        supabase.from("resident_list_view").select("resident_id").not("current_status", "in", "(Deceased,Adopted)").order("resident_id").range(from, to).returns<Row[]>(),
      ),
      readAllRows<Dose>((from, to) =>
        supabase.from("immunization_records").select("resident_id, immunization_type_id, date_administered").is("archived_at", null).order("id").range(from, to).returns<Dose[]>(),
      ),
    ]);
    if (types.error) throw new Error(`Residents list: could not read vaccine types: ${types.error.message}`);
    const asked = types.data.filter((t) => !a || t.id === a);
    return { found: ids(vaccineRows(live.map((r) => r.resident_id), asked, doses, today).filter(due)), negate: false };
  }

  if (kind === "blood") {
    type B = Row & { is_overdue: boolean; next_due_date: string | null; never_tested: boolean };
    const rows = await readAllRows<B>((from, to) =>
      supabase.from("blood_test_next_due").select("resident_id, is_overdue, next_due_date, never_tested").order("resident_id").range(from, to).returns<B[]>(),
    );
    return { found: ids(rows.filter((r) => (mode === "none" ? r.never_tested : due(r)))), negate: false };
  }

  if (kind === "meds") {
    const rows = await readAllRows<Row>((from, to) => {
      let q = supabase.from("prescriptions").select("resident_id").is("archived_at", null).lte("start_date", today).or(`end_date.is.null,end_date.gte.${today}`);
      if (a) q = q.eq("medication_id", a);
      return q.order("id").range(from, to).returns<Row[]>();
    });
    return { found: ids(rows), negate: mode === "none" };
  }

  if (kind === "kg") {
    type W = Row & { weight_kg: number };
    const rows = await readAllRows<W>((from, to) =>
      supabase.from("weight").select("resident_id, weight_kg").is("archived_at", null).order("date", { ascending: false }).order("id").range(from, to).returns<W[]>(),
    );
    const latest = new Map<string, number>();
    for (const r of rows) if (!latest.has(r.resident_id)) latest.set(r.resident_id, Number(r.weight_kg));
    const x = Number(a);
    const y = Number(b);
    const fits = (n: number) =>
      mode === "gt" ? n > x : mode === "ge" ? n >= x : mode === "lt" ? n < x : mode === "le" ? n <= x : n >= Math.min(x, y) && n <= Math.max(x, y);
    return { found: new Set([...latest].filter(([, n]) => fits(n)).map(([id]) => id)), negate: false };
  }

  const from_ = /^\d{4}-\d{2}-\d{2}$/.test(a) ? a : "";
  const to_ = /^\d{4}-\d{2}-\d{2}$/.test(b) ? b : "";
  const rows = await readAllRows<Row>((from, to) => {
    const column = kind === "weighed" ? "date" : "appointment_date";
    let q = supabase.from(kind === "weighed" ? "weight" : "clinic_visits").select("resident_id").is("archived_at", null);
    // A visit that was called off, or is still to come, has not happened.
    if (kind === "visit") q = q.neq("status", "cancelled").lt(column, addDaysIso(today, 1));
    if (from_) q = q.gte(column, from_);
    if (to_) q = q.lt(column, addDaysIso(to_, 1));
    return q.order("id").range(from, to).returns<Row[]>();
  });
  return { found: ids(rows), negate: mode === "none" };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** An address typed by hand must not reach the database as a bad value. */
const VALID: Record<Kind, (parts: string[]) => boolean> = {
  vax: ([m, id]) => ["due", "overdue", "none"].includes(m) && (!id || UUID.test(id)),
  blood: ([m]) => ["due", "overdue", "none"].includes(m),
  meds: ([m, id]) => ["on", "none"].includes(m) && (!id || UUID.test(id)),
  kg: ([m, a, b]) => ["gt", "ge", "lt", "le", "bt"].includes(m) && Number.isFinite(Number(a)) && (m !== "bt" || Number.isFinite(Number(b))),
  weighed: ([m]) => m === "yes" || m === "none",
  visit: ([m]) => m === "yes" || m === "none",
};

export async function loadRecordFilters(
  supabase: Supabase,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<{ match: RecordMatch | null; applied: AppliedRecord[]; denied: Kind[] }> {
  const asked = RECORD_PARAMS.flatMap((kind) => {
    const value = searchParams[kind];
    return typeof value === "string" && VALID[kind](value.split(":")) ? [{ kind, value }] : [];
  });
  if (!asked.length) return { match: null, applied: [], denied: [] };

  const perms = await loadPermissions();
  const allowed = asked.filter((f) => can(perms, READS[f.kind], "read"));
  const denied = asked.filter((f) => !allowed.includes(f)).map((f) => f.kind);
  if (!allowed.length) return { match: null, applied: [], denied };

  const results = await Promise.all(allowed.map((f) => matching(supabase, f.kind, f.value)));
  const applied = await Promise.all(
    allowed.map(async ({ kind, value }) => {
      const id = kind === "vax" || kind === "meds" ? value.split(":")[1] : undefined;
      if (!id) return { kind, value, name: null, labels: null };
      const { data } = await supabase
        .from(kind === "vax" ? "picker_immunization_types" : "picker_medications")
        .select("name, labels")
        .eq("id", id)
        .maybeSingle<{ name: string; labels: Labels }>();
      return { kind, value, name: data?.name ?? null, labels: data?.labels ?? null };
    }),
  );

  const everyone = ids(
    await readAllRows<Row>((from, to) => supabase.from("resident_list_view").select("resident_id").order("resident_id").range(from, to).returns<Row[]>()),
  );
  const kept = [...everyone].filter((id) => results.every((r) => r.found.has(id) !== r.negate));
  const match =
    kept.length <= MAX_INCLUDE
      ? { ids: kept, exclude: false }
      : { ids: [...everyone].filter((id) => !kept.includes(id)), exclude: true };
  return { match, applied, denied };
}

/** The type or medication's name in the reader's language, for the tag. */
export const recordName = (r: AppliedRecord, locale: Locale) => (r.name ? (labelIn(r.labels, "name", locale) ?? r.name) : null);

