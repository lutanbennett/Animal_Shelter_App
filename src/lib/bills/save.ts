import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbRefusal } from "@/lib/db-refusal";
import { formDateColumns, type DatePrecision } from "@/lib/bills/date-precision";
import { payerColumns } from "@/lib/bills/payer";
import { coversMonthDate, readingClash, readingDate } from "@/lib/bills/utility";
import { makeTypedReceipt } from "@/lib/bills/typed-receipt";
import { dbErrorText } from "@/lib/db-error-text";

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
  /** #bagcs t3: the stock item a person named when they accepted the quantity read from the description ("" = not taken up). */
  stockItemId?: string;
  /** On a Deposit line: the deposit bill it settles ("" = none). */
  depositBillId?: string;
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
  /** Who paid with their own money (lib/bills/payer.ts); "" = the shelter. Undefined leaves a filed bill's payer as it is. */
  payer?: string;
  /** The number printed on the document (0579). Undefined = a door that does not show it: the key is omitted, so a number is never wiped. "" clears it. */
  invoiceNumber?: string;
};

/** As number(), but a minus is allowed (a Discount or Deposit line, or a refund total). */
const signed = (raw: string): number | null | "bad" => {
  const v = raw.trim().replace(/,/g, "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= 99_999_999.99 ? Math.round(n * 100) / 100 : "bad";
};

const number = (raw: string): number | null | "bad" => {
  const v = raw.trim().replace(/,/g, "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
};

/** cardId: the waiting card being finalised; the database then saves the bill, moves its photos and stamps the card together. */
export async function writeBill(input: BillInput, t: Dictionary, cardId?: string, fromSlip?: boolean): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const e = t.bills.errors;
  const perms = await loadPermissions();
  if (!can(perms, "bills.all") || (input.id && !can(perms, "bills.correct"))) return { ok: false, error: e.notAuthorized };
  const total = signed(input.amount);
  if (total === "bad") return { ok: false, error: e.costInvalid };
  if (total == null) return { ok: false, error: e.amountNeeded };
  const amount = { value: total };
  const vat = parseBahtAmount(input.vat);
  if (!vat.ok) return { ok: false, error: e.costInvalid };
  if (vat.value != null && vat.value > Math.max(amount.value, 0)) return { ok: false, error: e.vatTooBig };
  const dateCols = formDateColumns(input.precision, input.date, todayIso());
  if (!dateCols) return { ok: false, error: e.dateInvalid };
  if (input.id && !input.reason.trim()) return { ok: false, error: t.bills.correct.reasonNeeded };

  const supabase = await createClient();
  // Which of the lines are Discount or Deposit: only those may carry a minus.
  const kindIds = [...new Set(input.lines.map((l) => l.kindId).filter(Boolean))];
  const keyOf = new Map<string, string>();
  if (kindIds.length) {
    const { data: ks, error: kErr } = await supabase.from("bill_kinds").select("id, key").in("id", kindIds).returns<{ id: string; key: string }[]>();
    if (kErr) return { ok: false, error: `${e.failed}: ${await dbErrorText("bills.save", kErr)}` };
    for (const k of ks ?? []) keyOf.set(k.id, k.key);
  }
  const mayBeMinus = (kindId: string) => ["discount", "deposit"].includes(keyOf.get(kindId) ?? "");
  const entered = input.lines.filter((l) => !l.unallocated);
  const lines: Record<string, unknown>[] = [];
  const madeDeliveries: string[] = [];
  const undoDeliveries = async () => { if (madeDeliveries.length) await supabase.from("stock_deliveries").delete().in("id", madeDeliveries); };
  const readings: ({ cols: Record<string, unknown>; accountId: string; end: string; replace: string | null } | null)[] = [];
  for (const l of input.lines) {
    // A Discount carries its own VAT share, which is a minus (#bdisc t4); every other line's is not.
    const typed = l.kindId && mayBeMinus(l.kindId) ? signed(l.vatTyped) : number(l.vatTyped);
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
    let price = mayBeMinus(l.kindId) ? signed(l.amount) : number(l.amount);
    if (price === "bad") return { ok: false, error: e.costInvalid };
    if (!mayBeMinus(l.kindId) && l.amount.trim().startsWith("-")) return { ok: false, error: t.bills.entry.minusOnly };
    if (l.depositBillId && keyOf.get(l.kindId) !== "deposit") return { ok: false, error: e.costInvalid };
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
        reading = { accountId: l.accountId, end: readingDate(covers, dateCols.bill_date, todayIso())!, replace: null, cols: { opening_reading: opening, closing_reading: closing, units_used: units, unit_label: r.label.trim() || null, unit_rate: rate } };
      }
    }
    // An accepted suggestion makes its delivery through the same rows the Deliveries screen writes; skipped, nothing is made.
    let receiptId = l.stockReceiptId;
    if (l.stockItemId && !receiptId && can(perms, "stock.delivery")) {
      const made = await makeTypedReceipt(supabase, l.description, l.stockItemId, input.supplierId);
      if (made) { receiptId = made.receiptId; madeDeliveries.push(made.deliveryId); }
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
      stock_receipt_id: receiptId,
      ...(l.depositBillId ? { deposit_bill_id: l.depositBillId } : {}),
      ...vatFields,
    });
  }

  const settles = lines.some((l) => l.deposit_bill_id);
  if (amount.value < 0 && !settles) return { ok: false, error: t.bills.entry.refundNeedsDeposit };
  // Correcting a deposit bill must not remove its Deposit line once another bill's line settles it (the schema does not block it).
  if (input.id) {
    const keeps = lines.some((l) => keyOf.get(String(l.kind_id)) === "deposit" && Number(l.amount) > 0);
    if (!keeps) {
      const { count } = await supabase.from("bill_lines").select("id", { count: "exact", head: true }).eq("deposit_bill_id", input.id);
      if (count) return { ok: false, error: t.bills.entry.depositSettled };
    }
  }
  // Correcting replaces the lines, so the readings that hung off the old ones are noted first and re-written or removed.
  const oldReadings: string[] = [];
  if (input.id) {
    const { data: old, error } = await supabase.from("meter_readings").select("id, bill_lines!inner(bill_id)").eq("bill_lines.bill_id", input.id).returns<{ id: string }[]>();
    if (error) return { ok: false, error: `${e.failed}: ${await dbErrorText("bills.save", error)}` };
    oldReadings.push(...(old ?? []).map((r) => r.id));
  }

  // Checked before anything is written, so a second bill for one meter and month is refused whole, never filed over the first.
  const claimed = new Set<string>();
  for (const r of readings) {
    if (!r) continue;
    const month = r.end.slice(0, 7);
    const [y, m] = month.split("-").map(Number);
    const { data: held, error: hErr } = await supabase
      .from("meter_readings")
      .select("id, period_end, bill_lines(bills!bill_lines_bill_fkey(voided_at))")
      .eq("account_id", r.accountId)
      .gte("period_end", `${month}-01`)
      .lte("period_end", readingDate(`${month}-01`)!)
      .returns<{ id: string; period_end: string; bill_lines: { bills: { voided_at: string | null } | null } | null }[]>();
    if (hErr) { await undoDeliveries(); return { ok: false, error: `${e.failed}: ${await dbErrorText("bills.save", hErr)}` }; }
    const verdict = readingClash(r.end, (held ?? []).map((h) => ({ id: h.id, period_end: h.period_end, voided: !!h.bill_lines?.bills?.voided_at })), oldReadings);
    const key = `${r.accountId}|${month}`;
    if (verdict.clash || claimed.has(key)) { await undoDeliveries(); return { ok: false, error: t.bills.utilities.readingClash(`${m}/${y}`) }; }
    claimed.add(key);
    r.replace = verdict.replace;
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
      ...(input.invoiceNumber === undefined ? {} : { invoice_number: input.invoiceNumber.trim() }),
      correction_reason: input.reason,
      ...(input.payer === undefined ? {} : payerColumns(input.payer)),
    },
    p_lines: lines,
  };
  // A slip made into a bill: the supplier a person chose for the payee name printed on it is the correction (#lrnnm t3). Read before the card is filed.
  let slipPayee = "";
  if (cardId && fromSlip && input.supplierId) {
    const { data: card } = await supabase.from("bills_inbox").select("slip_payee").eq("id", cardId).maybeSingle<{ slip_payee: string | null }>();
    slipPayee = (card?.slip_payee ?? "").trim();
  }
  const { data: id, error } = cardId && fromSlip
    ? await supabase.rpc("make_bill_from_slip", { p_card: cardId, p_bill: args.p_bill, p_lines: args.p_lines })
    : cardId
    ? await supabase.rpc("finalise_bill_card", { p_card: cardId, p_bill: args.p_bill, p_lines: args.p_lines })
    : await supabase.rpc("save_bill", { p_bill: args.p_bill, p_lines: args.p_lines });
  if (error) { await undoDeliveries(); return { ok: false, error: dbRefusal("bills.saveBill", error, t).error }; }

  if (slipPayee && can(await loadPermissions(), "suppliers.directory", "edit")) {
    // A second step that never undoes the bill. Insert only: a name already held for this supplier (typed, or the suggestion the person
    // kept) conflicts and is left alone; one held for another supplier makes two, which later asks a question. Asks what the insert
    // policy asks (suppliers.directory, 0573); without it nothing is learned.
    await supabase.from("supplier_payees").insert({ name: slipPayee, supplier_id: input.supplierId, is_processor: false, source: "learned" });
  }
  const written: string[] = [];
  if (readings.some(Boolean)) {
    // save_bill keeps the entered lines in the order sent; the unallocated one is separate.
    const { data: saved, error: readError } = await supabase
      .from("bill_lines")
      .select("id, position")
      .eq("bill_id", id as string)
      .eq("is_unallocated", false)
      .order("position")
      .returns<{ id: string; position: number }[]>();
    if (readError) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${await dbErrorText("bills.save", readError)}` };
    for (const [i, r] of readings.entries()) {
      if (!r) continue;
      const line = saved?.[i];
      const values = { ...r.cols, account_id: r.accountId, bill_line_id: line?.id ?? null, period_end: r.end };
      // Never an upsert: a reading another bill wrote since the check above is refused by the unique index, not written over.
      const table = supabase.from("meter_readings");
      const { data: row, error: rErr } = await (r.replace ? table.update(values).eq("id", r.replace) : table.insert(values))
        .select("id")
        .single<{ id: string }>();
      if (rErr) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${await dbErrorText("bills.save", rErr)}` };
      written.push(row.id);
    }
  }
  const stale = oldReadings.filter((r) => !written.includes(r));
  if (stale.length > 0) {
    const { error: dErr } = await supabase.from("meter_readings").delete().in("id", stale);
    if (dErr) return { ok: false, error: `${t.bills.utilities.readingNotSaved}: ${await dbErrorText("bills.save", dErr)}` };
  }
  return { ok: true, id: id as string };
}
