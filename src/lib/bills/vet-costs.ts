import type { SupabaseClient } from "@supabase/supabase-js";
import { allRows } from "@/lib/bills/export";
import { localLabel } from "@/lib/translations/labels";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Veterinary care billed per animal over a date range (#orgcl t6, docs/decisions/2026-12-18-vet-cost-per-animal.md).
 *
 * THE RULE: a bill line is veterinary care when it names an animal AND a clinic visit (clinic_visit_id, which only a vet
 * appointment line can carry, and which points at a visit at a clinic). Medicine is bought in bulk through stock, carries
 * no animal and no visit, so it is never counted. A line naming an animal but no visit is not counted (0533 says the same
 * about it). Voided bills and unpriced lines are left out. The date is the day printed on the bill: a bill dated only to a
 * month or year has no day, so it is counted in `undated` rather than guessed into the range.
 *
 * This is what was BILLED for veterinary care, not what the animal cost the shelter.
 */
export type VetLine = {
  lineId: string;
  residentId: string;
  animal: string;
  date: string;
  clinic: string;
  visitDate: string;
  amount: number;
};
export type VetAnimalTotal = { residentId: string; animal: string; visits: number; lines: number; total: number };
export type VetCostReport = { lines: VetLine[]; animals: VetAnimalTotal[]; total: number; undated: number };

type Row = {
  id: string;
  resident_id: string | null;
  clinic_visit_id: string | null;
  amount: number | string | null;
  bills: { bill_date: string | null; date_precision: string };
};

/** Pure: group lines by animal, biggest total first. */
export function totalsByAnimal(lines: VetLine[], visitOf: (l: VetLine) => string): VetAnimalTotal[] {
  const by = new Map<string, VetAnimalTotal & { seen: Set<string> }>();
  for (const l of lines) {
    const e = by.get(l.residentId) ?? { residentId: l.residentId, animal: l.animal, visits: 0, lines: 0, total: 0, seen: new Set<string>() };
    e.lines += 1;
    e.total = Math.round((e.total + l.amount) * 100) / 100;
    e.seen.add(visitOf(l));
    e.visits = e.seen.size;
    by.set(l.residentId, e);
  }
  return [...by.values()].map(({ seen: _seen, ...rest }) => rest).sort((a, b) => b.total - a.total || a.animal.localeCompare(b.animal));
}

/** Reads bill_lines (asks bills.all through row security), so only a page or route that has asked bills.all calls it. */
export async function loadVetCosts(supabase: SupabaseClient, locale: Locale, from: string, to: string, { visits: withVisits = true }: { visits?: boolean } = {}): Promise<VetCostReport> {
  const [rows, animals, visits] = await Promise.all([
    allRows<Row>((a, b) =>
      supabase
        .from("bill_lines")
        .select("id, resident_id, clinic_visit_id, amount, bills!bill_lines_bill_fkey!inner(bill_date, date_precision)")
        .not("clinic_visit_id", "is", null)
        .not("amount", "is", null)
        .is("bills.voided_at", null)
        .order("id")
        .range(a, b),
    ),
    supabase.rpc("bill_animal_picker"),
    // The clinic and visit date are only in the CSV.
    withVisits
      ? allRows<{ id: string; appointment_date: string; clinic_name: string | null; clinic_labels: Labels }>((a, b) => supabase.rpc("bill_visit_picker").range(a, b))
      : Promise.resolve([]),
  ]);
  const names = new Map(((animals.data ?? []) as { id: string; name: string; thai_name: string | null }[]).map((r) => [r.id, localLabel(locale, r.name, r.thai_name)]));
  const visitInfo = new Map(visits.map((v) => [v.id, v]));
  const lines: VetLine[] = [];
  let undated = 0;
  for (const r of rows) {
    if (!r.resident_id || !r.clinic_visit_id) continue;
    const date = r.bills.bill_date;
    if (r.bills.date_precision !== "day" || !date) {
      undated += 1;
      continue;
    }
    if (date < from || date > to) continue;
    const v = visitInfo.get(r.clinic_visit_id);
    lines.push({
      lineId: r.id,
      residentId: r.resident_id,
      animal: names.get(r.resident_id) ?? "",
      date,
      clinic: v?.clinic_name ? labelOr(v.clinic_labels, "name", locale, v.clinic_name) : "",
      visitDate: v?.appointment_date?.slice(0, 10) ?? "",
      amount: Number(r.amount),
    });
  }
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.lineId.localeCompare(b.lineId));
  const visitKey = new Map(rows.map((r) => [r.id, r.clinic_visit_id ?? ""]));
  const totals = totalsByAnimal(lines, (l) => visitKey.get(l.lineId) ?? "");
  const total = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  return { lines, animals: totals, total, undated };
}

/** The range from a query string: valid ISO days, from <= to, else the calendar year so far. */
export function vetRange(fromRaw: string | undefined, toRaw: string | undefined, today: string): { from: string; to: string } {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const from = fromRaw && iso.test(fromRaw) ? fromRaw : `${today.slice(0, 4)}-01-01`;
  const to = toRaw && iso.test(toRaw) ? toRaw : today;
  return from <= to ? { from, to } : { from: to, to: from };
}
