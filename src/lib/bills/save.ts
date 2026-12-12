import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbRefusal } from "@/lib/db-refusal";
import { formDateColumns, type DatePrecision } from "@/lib/bills/date-precision";
import { coversMonthDate } from "@/lib/bills/utility";

// The one way the app writes a bill (#bdsln): validate, call save_bill(), then the meter readings. Used by the bill screen
// and by the Bills inbox when it files a card. It asks bills.all, and bills.correct for an existing bill.

export type ReadingInput = { opening: string; closing: string; units: string; label: string; rate: string };
export type LineInput = {
  kindId: string;
  description: string;
  amount: string;
  /** Null takes the type's preset. */
  vatApplicable: boolean | null;
  /** A VAT figure a person typed, "" to have it worked out. */
  vatTyped: string;
  unallocated?: boolean;
  premisesId: string;
  accountId: string;
  coversMonth: string;
  maintenanceId: string;
  residentId: string;
  clinicVisitId: string;
  stockReceiptId: string;
  reading?: ReadingInput;
};
export type BillInput = {
  id: string;
  supplierId: string;
  supplierLocationId: string;
  noName: boolean;
  date: string;
  precision: DatePrecision;
  amount: string;
  vat: string;
  note: string;
  reason: string;
  lines: LineInput[];
};

const number = (raw: string): number | null | "bad" => {
  const v = raw.trim().replace(/,/g, "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
};

/** cardId: the waiting card being finalised; the database then saves the bill, moves its photos and stamps the card together. */
export async function writeBill(input: BillInput, t: Dictionary, cardId?: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const e = t.bills.errors;
  const perms = await loadPermissions();
  if (!can(perms, "bills.all") || (input.id && !can(perms, "bills.correct"))) return { ok: false, error: e.notAuthorized };
  const amount = parseBahtAmount(input.amount);
  if (!amount.ok) return { ok: false, error: e.costInvalid };
  if (amount.value == null) return { ok: false, error: e.amountNeeded };
  const vat = parseBahtAmount(input.vat);
  if (!vat.ok) return { ok: false, error: e.costInvalid };
  if (vat.value != null && vat.value > amount.value) return { ok: false, error: e.vatTooBig };
  const dateCols = formDateColumns(input.precision, input.date, todayIso());
  if (!dateCols) return { ok: false, error: e.dateInvalid };
  if (input.id && !input.reason.trim()) return { ok: false, error: t.bills.correct.reasonNeeded };

  const entered = input.lines.filter((l) => !l.unallocated);
  const lines: Record<string, unknown>[] = [];
  const readings: ({ cols: Record<string, unknown>; accountId: string } | null)[] = [];
  for (const l of input.lines) {
    const typed = number(l.vatTyped);
    if (typed === "bad") return { ok: false, error: e.costInvalid };
    const vatFields = {
      ...(l.vatApplicable == null ? {} : { vat_applicable: l.vatApplicable }),
      ...(typed == null || l.vatApplicable === false ? {} : { vat_amount: typed }),
    };
    if (l.unallocated) {
      lines.push({ is_unallocated: true, ...vatFields });
      continue;
    }
    if (!l.kindId) return { ok: false, error: e.kindNeeded };
    let price = number(l.amount);
    if (price === "bad") return { ok: false, error: e.costInvalid };
    // An ordinary one-line bill: the line with no price of its own is the whole bill.
    if (price == null && entered.length === 1) price = amount.value;
    const covers = l.coversMonth ? coversMonthDate(l.coversMonth) : null;
    if (l.coversMonth && !covers) return { ok: false, error: e.monthNeeded };

    let reading: (typeof readings)[number] = null;
    if (l.reading) {
      const r = l.reading;
      const [opening, closing, units, rate] = [r.opening, r.closing, r.units, r.rate].map(number);
      if ([opening, closing, units, rate].includes("bad")) return { ok: false, error: t.bills.utilities.readingInvalid };
      if (opening != null || closing != null || units != null || rate != null || r.label.trim()) {
        if (closing == null && units == null) return { ok: false, error: t.bills.utilities.readingNeedsValue };
        if (!l.accountId) return { ok: false, error: t.bills.utilities.readingNeedsAccount };
        reading = { accountId: l.accountId, cols: { opening_reading: opening, closing_reading: closing, units_used: units, unit_label: r.label.trim() || null, unit_rate: rate } };
      }
    }
    readings.push(reading);
    lines.push({
      kind_id: l.kindId,
      description: l.description,
      amount: price,
      premises_id: l.premisesId,
      account_id: l.accountId,
      covers_month: covers,
      maintenance_id: l.maintenanceId,
      resident_id: l.residentId,
      clinic_visit_id: l.clinicVisitId,
      stock_receipt_id: l.stockReceiptId,
      ...vatFields,
    });
  }

  const supabase = await createClient();
  // Correcting replaces the lines, so the readings that hung off the old ones are noted first and re-written or removed.
  const oldReadings: string[] = [];
  if (input.id) {
    const { data: old, error } = await supabase.from("meter_readings").select("id, bill_lines!inner(bill_id)").eq("bill_lines.bill_id", input.id).returns<{ id: string }[]>();
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    oldReadings.push(...(old ?? []).map((r) => r.id));
  }

  const args = {
    p_bill: {
      id: input.id,
      supplier_id: input.supplierId,
      supplier_location_id: input.supplierLocationId,
      no_name_on_receipt: !input.supplierId && input.noName,
      ...dateCols,
      amount: amount.value,
      vat_amount: vat.value,
      note: input.note,
      correction_reason: input.reason,
    },
    p_lines: lines,
  };
  const { data: id, error } = cardId
    ? await supabase.rpc("finalise_bill_card", { p_card: cardId, p_bill: args.p_bill, p_lines: args.p_lines })
    : await supabase.rpc("save_bill", { p_bill: args.p_bill, p_lines: args.p_lines });
  if (error) return { ok: false, error: dbRefusal("bills.saveBill", error, t).error };

  const written: string[] = [];
  if (readings.some(Boolean)) {
    // save_bill keeps the entered lines in the order sent; the unallocated one is separate.
    const { data: saved, error: readError } = await supabase
      .from("bill_lines")
      .select("id, position, covers_month")
      .eq("bill_id", id as string)
      .eq("is_unallocated", false)
      .order("position")
      .returns<{ id: string; position: number; covers_month: string | null }[]>();
    if (readError) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${readError.message}` };
    for (const [i, r] of readings.entries()) {
      if (!r) continue;
      const line = saved?.[i];
      const periodEnd = dateCols.bill_date ?? line?.covers_month ?? todayIso();
      const { data: row, error: rErr } = await supabase
        .from("meter_readings")
        .upsert({ ...r.cols, account_id: r.accountId, bill_line_id: line?.id ?? null, period_end: periodEnd }, { onConflict: "account_id,period_end" })
        .select("id")
        .single<{ id: string }>();
      if (rErr) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${rErr.message}` };
      written.push(row.id);
    }
  }
  const stale = oldReadings.filter((r) => !written.includes(r));
  if (stale.length > 0) {
    const { error: dErr } = await supabase.from("meter_readings").delete().in("id", stale);
    if (dErr) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${dErr.message}` };
  }
  return { ok: true, id: id as string };
}
