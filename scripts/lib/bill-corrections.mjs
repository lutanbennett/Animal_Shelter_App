// Pure logic for scripts/correct-bills-from-photos.mjs (#blimp t68). No I/O, so a test can run it.
//
// The corrections file is the one Lutan approved on 2026-12-24: one row per receipt photo that disagreed with the bill.
// Columns: "bill no","photo","what","on the bill","on the receipt","bill status","how sure","decision".
// Only rows whose decision starts APPROVED are corrections. Everything else is reported and left.
import { parseCsv } from "./bill-photo-match.mjs";

/** Bills Lutan said stay as they are (21, 106, 165, 228: the receipt cannot be read for sure; 886: stays at its amount on his word). */
export const LEAVE_ALONE = new Set(["21", "106", "165", "228", "886"]);

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** A date as written on the sheet or the receipt -> { precision, bill_date, bill_period } as the bills table holds it, or null. */
export function sheetDate(text) {
  const t = String(text ?? "").trim();
  let m;
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) {
    const d = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (Number.isNaN(Date.parse(d + "T00:00:00Z")) || new Date(d + "T00:00:00Z").toISOString().slice(0, 10) !== d) return null;
    return { precision: "day", bill_date: d, bill_period: null };
  }
  if ((m = /^(\d{1,2})\/(\d{4})$/.exec(t)) && Number(m[1]) >= 1 && Number(m[1]) <= 12) return { precision: "month", bill_date: null, bill_period: `${m[2]}-${m[1].padStart(2, "0")}-01` };
  if (/^\d{4}$/.test(t)) return { precision: "year", bill_date: null, bill_period: `${t}-01-01` };
  if (/^not legible$/i.test(t) || t === "") return { precision: "none", bill_date: null, bill_period: null };
  return null;
}

export const sameDate = (a, b) => !!a && !!b && a.precision === b.precision && (a.bill_date ?? null) === (b.bill_date ?? null) && (a.bill_period ?? null) === (b.bill_period ?? null);
export const showDate = (d) => (!d ? "?" : d.precision === "day" ? d.bill_date : d.precision === "none" ? "no date" : `${d.bill_period.slice(0, d.precision === "month" ? 7 : 4)} (${d.precision})`);

/** Parse the corrections file into rows: { billNo, sheetBill, kind, before, after, status, decision, approved, leave }. */
export function parseCorrections(csvText) {
  const [head, ...rest] = parseCsv(csvText);
  const h = head.map((x) => x.trim());
  const col = (n) => h.indexOf(n);
  for (const n of ["bill no", "what", "on the bill", "on the receipt", "bill status", "decision"]) if (col(n) < 0) throw new Error(`the corrections file has no "${n}" column`);
  return rest.filter((r) => r.length >= h.length && r[col("bill no")]?.trim()).map((r) => {
    const billNo = r[col("bill no")].trim();
    const sheetBill = billNo.split(/[ .]/)[0];
    const what = r[col("what")].trim().toLowerCase();
    const kind = what === "amount" ? "amount" : what.startsWith("date") ? "date" : what === "animal" ? "animal" : what === "doubled bill" ? "doubled" : "unknown";
    const decision = r[col("decision")].trim();
    return {
      billNo, sheetBill, kind, before: r[col("on the bill")].trim(), after: r[col("on the receipt")].trim(),
      status: r[col("bill status")].trim(), decision, approved: /^APPROVED/i.test(decision), leave: LEAVE_ALONE.has(sheetBill),
    };
  });
}

/** A doubled-bill row -> { loaded, typed, receipt, amount } (the loaded copy is voided, the typed bill kept and given the receipt number). */
export function voidPairing(row) {
  const loaded = row.before.match(UUID)?.[0]?.toLowerCase();
  const typed = row.after.match(UUID)?.[0]?.toLowerCase();
  const receipt = /receipt no\.?\s*(\d+)/i.exec(row.after)?.[1];
  const amount = /^(\d+(?:\.\d+)?)\s*:/.exec(row.before)?.[1];
  if (!loaded || !typed || !receipt || loaded === typed) return null;
  return { loaded, typed, receipt, amount: amount == null ? null : Number(amount) };
}

/** An animal row -> { from, to } resident codes ("R-0183"). */
export function animalMove(row) {
  const from = /R-\d{3,}/.exec(row.before)?.[0];
  const to = /R-\d{3,}/.exec(row.after)?.[0];
  return from && to && from !== to ? { from, to } : null;
}

const cents = (n) => Math.round(Number(n) * 100);

/**
 * New amounts for a bill's lines so they add to the new total. lines: [{ id, amount }] in position order.
 * One line takes the new total. Several lines: the whole difference goes on the largest line (the first one if tied), and the
 * result is refused (null) if that would take any line below zero. The dry run prints every changed line, so a person sees it.
 */
export function respread(lines, newTotal) {
  if (!lines.length) return null;
  const total = lines.reduce((n, l) => n + cents(l.amount), 0);
  const diff = cents(newTotal) - total;
  if (lines.length === 1) return cents(newTotal) < 0 ? null : [{ id: lines[0].id, from: Number(lines[0].amount), to: cents(newTotal) / 100 }];
  let big = 0;
  lines.forEach((l, i) => { if (cents(l.amount) > cents(lines[big].amount)) big = i; });
  const to = cents(lines[big].amount) + diff;
  if (to < 0) return null;
  return [{ id: lines[big].id, from: Number(lines[big].amount), to: to / 100 }];
}

/**
 * Of the records the load made from a bill, which move with a date change and which make it a question.
 * visits: [{ id, day, otherBills }] (day = the visit's day, otherBills = unvoided OTHER bills with lines on it).
 * deliveries: [{ id, bill_date, otherBills }]. oldDate/newDate: sheetDate shapes.
 * A record moves only when it sits on the bill's old day; it is a question when it would move but another bill shares it,
 * or when the bill's new date is not a single day (a visit cannot sit on "March").
 */
export function datedFollowers({ visits, deliveries, oldDate, newDate }) {
  const move = { visits: [], deliveries: [] }, questions = [];
  if (oldDate?.precision !== "day") return { move, questions };
  for (const v of visits) {
    if (v.day !== oldDate.bill_date) continue;
    if (v.otherBills > 0) questions.push(`visit ${v.id} is on the old day and ${v.otherBills} other bill(s) also have lines on it`);
    else if (newDate.precision !== "day") questions.push(`visit ${v.id} is on the old day and the new date is not a single day`);
    else move.visits.push(v.id);
  }
  for (const d of deliveries) {
    if (d.bill_date !== oldDate.bill_date) continue;
    if (d.otherBills > 0) questions.push(`delivery ${d.id} is on the old day and ${d.otherBills} other bill(s) also have lines on it`);
    else if (newDate.precision !== "day") questions.push(`delivery ${d.id} is on the old day and the new date is not a single day`);
    else move.deliveries.push(d.id);
  }
  return { move, questions };
}

const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
/** The doubled bill, as SQL: void the loaded copy FIRST (pointing at the typed bill), then give the typed bill the receipt number. */
export function doubledSql({ loaded, typed, receipt, reason }) {
  return `update bills set voided_at = now(), void_reason = ${lit("Loaded twice: the same receipt was typed by hand on 14 December (#blimp t68)")}, duplicate_of = ${lit(typed)} where id = ${lit(loaded)} and voided_at is null;
update bills set invoice_number = ${lit(receipt)}, correction_reason = ${lit(reason)} where id = ${lit(typed)};`;
}
