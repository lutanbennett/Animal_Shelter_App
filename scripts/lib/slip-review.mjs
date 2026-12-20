// The bulk slip sort (#bphfl t6, #slgap t8): every slip ends in exactly ONE place. Pure: rows in, rows out, no files, no network.
// Tested on INVENTED rows only (slip-review.test.mjs): real slips and bills never go in this repository.
// It calls matchSlips and slipKind (src/lib/bills) rather than keeping a second copy of either rule.
import { matchSlips, parseAmount } from "../../src/lib/bills/slip-match.ts";
import { slipKind } from "../../src/lib/bills/slip-kind.ts";

export const PLACES = ["matched", "possible", "none", "income", "notslip"];
// Money coming IN, read from the slip's own note: a hint a person confirms, never a reason to hide a row. Every slip in the
// folders is an outgoing transfer, so an incoming one shows up as a transfer between the holder's own accounts with an item sold.
export const INCOME = /\b(sold|sale of|sales|income|fundrais\w*|donation received|refund(ed)?)\b|ขายได้|ขายของ|รายได้|ระดมทุน/i;

export const norm = (v) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const addDays = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);

// Words on a slip that point to a kind of bill. A same-day, same-amount match proves little by itself (round amounts collide), so a
// match is kept only when the slip and the bill read as the same business or the same kind of spending. Fails OPEN when the bill
// carries no text at all (nothing to compare), so it never demotes on missing data.
const KIND_WORDS = [
  [/fuel|diesel|petrol|gasohol|น้ำมัน/i, /fuel/i], [/\bmed|medic|vaccine|pharm|drug|fluid|tablet|vet\b|clinic|hospital|doctor|\bdr\b|ยา|สัตว์/i, /medicine|vet/i],
  [/electric|\bpea\b|ไฟฟ้า/i, /electric/i], [/water|ประปา/i, /water/i],
  [/food|rice|meat|chicken|makro|big c|canned|kibble|ข้าว|อาหาร/i, /food/i],
  [/hardware|hose|shade|cloth|broom|cage|mesh|tool|paint|cement|pipe|supplies|building|cleaning/i, /material|equipment/i], [/repair|tyre|tire|truck|car\b|vehicle|service/i, /vehicle/i],
];
const wordsOf = (s) => String(s ?? "").toLowerCase().split(/[^a-z\u0e00-\u0e7f0-9]+/).filter((w) => w.length > 3);
export function corroborated(slip, bill) {
  const hay = norm([bill.supplierId, bill.place, bill.kind, bill.desc].filter(Boolean).join(" "));
  if (!hay) return true;
  const text = slip.payee + " " + slip.note;
  if (wordsOf(text).some((w) => hay.includes(w))) return true;
  return KIND_WORDS.some(([slipWords, kind]) => slipWords.test(text) && kind.test(bill.kind ?? ""));
}

/** Supplier names already filled in on the bills become the payee map for this run (a slip names the payee exactly as a bill's supplier). */
export function payeesFromBills(bills, slips = []) {
  const names = new Map();
  for (const b of bills) if (b.supplierId) names.set(norm(b.supplierId), b.supplierId);
  const out = [...names.values()].map((n) => ({ name: n, supplierId: n, isProcessor: false }));
  for (const s of slips) if (/2c2p|omise|gateway/i.test(s.payee)) out.push({ name: s.payee, supplierId: null, isProcessor: true });
  return out;
}

/**
 * slips: { key, md5, amount, date, payee, note, bank, txn }   (key = transaction id, or the md5 when there is none)
 * bills: { id, date, amount(number), supplierId, coversMonth }   (date may be empty: a bill with no exact day)
 * Returns { rows, dayCounts } where each row is { slip, place, kind, why, group, billIds, rung, difference }.
 */
export function classify({ slips, bills, payees, nearDays = 3 }) {
  const rows = new Map();
  const put = (slip, place, extra = {}) => rows.set(slip.md5, { slip, place, kind: slipKind(slip.payee, slip.note), why: "", group: "", billIds: [], ...extra });
  const byTxn = new Map();
  for (const s of slips) if (s.txn) byTxn.set(s.txn, [...(byTxn.get(s.txn) ?? []), s]);
  const toMatch = [];
  for (const s of slips) {
    const kind = slipKind(s.payee, s.note);
    if (s.bank === "other" || (!s.amount && !s.payee && !s.txn)) put(s, "notslip", { why: "not a payment slip" });
    else if (s.txn && byTxn.get(s.txn).length > 1) put(s, "possible", { why: "two images carry the same transaction id", group: "txn:" + s.txn });
    else if (kind !== "wages" && INCOME.test(s.note)) put(s, "income", { why: "note reads like money coming in" });
    else if (kind === "wages" || kind === "lump") put(s, "none", { why: "set aside before matching: " + kind });
    else toMatch.push(s);
  }
  const dated = bills.filter((b) => isDay(b.date));
  const result = matchSlips(toMatch.map((s) => ({ id: s.md5, amount: s.amount, date: s.date, payee: s.payee })), dated.map((b) => ({ id: b.id, date: b.date, amount: b.amount, supplierId: b.supplierId })), payees);
  const claimed = new Set();
  const flaggedGroups = new Map();
  for (const s of toMatch) {
    const r = result[s.md5];
    const b0 = r.kind === "matched" ? bills.find((b) => b.id === r.billId) : null;
    if (r.kind === "matched" && r.rung === 2 && !corroborated(s, b0)) { put(s, "possible", { billIds: [r.billId], rung: 2, group: "weak:" + r.billId, why: "same day and amount, but the slip and the bill do not look like the same business" }); claimed.add(r.billId); }
    else if (r.kind === "matched" && r.rung < 3) { put(s, "matched", { billIds: [r.billId], rung: r.rung, why: r.rung === 1 ? "same day, amount and supplier" : "same day and amount" }); claimed.add(r.billId); }
    else if (r.kind === "matched") { put(s, "possible", { billIds: [r.billId], rung: 3, difference: r.difference, why: "same day and supplier, amount differs" }); claimed.add(r.billId); }
    else if (r.kind === "flagged") {
      const g = "flag:" + [s.md5, ...r.slipIds].sort()[0];
      put(s, "possible", { billIds: r.billIds, rung: r.rung, group: g, why: r.slipIds.length ? "several slips want the same bill" : "more than one bill fits" });
      r.billIds.forEach((b) => claimed.add(b));
      flaggedGroups.set(s.md5, g);
    } else put(s, "none", { why: r.kind === "needs" ? "slip has no readable " + r.missing : "no bill on that day" });
  }
  // Union the flagged slips that share a group so they sit together.
  for (const [md5, g] of flaggedGroups) { const o = rows.get(md5); o.group = g; }

  // Near misses for slips still with no bill: same amount a few days either side, or a bill with no exact day. A person decides.
  const free = bills.filter((b) => !claimed.has(b.id));
  const dayCounts = Array.from({ length: nearDays }, () => 0);
  for (const row of rows.values()) {
    if (row.place !== "none" || /set aside/.test(row.why)) continue;
    const amt = parseAmount(row.slip.amount);
    if (amt === null || !isDay(row.slip.date)) continue;
    const hits = [];
    for (let d = 1; d <= nearDays && !hits.length; d++) {
      const days = [addDays(row.slip.date, -d), addDays(row.slip.date, d)];
      const f = free.filter((b) => days.includes(b.date) && Math.abs(b.amount - amt) < 0.005);
      if (f.length) { hits.push(...f); dayCounts[d - 1]++; row.why = `same amount ${d} day${d > 1 ? "s" : ""} from the bill's date`; }
    }
    if (!hits.length) {
      const f = free.filter((b) => !isDay(b.date) && Math.abs(b.amount - amt) < 0.005 && (!b.coversMonth || b.coversMonth.slice(0, 7) === row.slip.date.slice(0, 7)));
      if (f.length) { hits.push(...f); row.why = "same amount on a bill with no exact day"; }
    }
    if (hits.length) { row.place = "possible"; row.billIds = hits.map((b) => b.id); row.group = "near:" + row.billIds.join(","); }
  }
  return { rows: [...rows.values()], dayCounts };
}

/** To review = every slip with no bill (a near miss, paid days off or against a bill with no exact day, is still unvetted, so it is here too), plus any slip a person already answered (an answer is never dropped). Sorted so like payees sit together. */
export function reviewRows(rows, answers = new Map()) {
  const out = rows.filter((r) => r.place === "none" || /^(near|weak):/.test(r.group) || answers.has(r.slip.key)).map((r) => {
    const a = answers.get(r.slip.key) ?? { answer: "", notes: "" };
    return { ...r, answer: a.answer, notes: a.notes, isNew: !answers.has(r.slip.key) };
  });
  out.sort((x, y) => norm(x.slip.payee).localeCompare(norm(y.slip.payee)) || x.slip.date.localeCompare(y.slip.date) || x.slip.key.localeCompare(y.slip.key));
  return out;
}

/** (payee, supplier) pairs proved by a same-day match on an amount no other slip or bill shares: suggestions for a person, loaded nowhere. */
export function suggestPayees(rows, bills) {
  const byId = new Map(bills.map((b) => [b.id, b]));
  const amt = (v) => (typeof v === "number" ? v : parseAmount(v));
  const add = (m, v) => m.set(v, (m.get(v) ?? 0) + 1);
  const billAmts = new Map(), slipAmts = new Map();
  bills.forEach((b) => add(billAmts, b.amount.toFixed(2)));
  rows.forEach((r) => { const a = amt(r.slip.amount); if (a !== null) add(slipAmts, a.toFixed(2)); });
  const pairs = new Map();
  for (const r of rows) {
    if (r.place !== "matched" || r.rung !== 2) continue;
    const b = byId.get(r.billIds[0]);
    const a = amt(r.slip.amount).toFixed(2);
    if (!b?.supplierId || !r.slip.payee || norm(b.supplierId) === norm(r.slip.payee)) continue;
    if (billAmts.get(a) !== 1 || slipAmts.get(a) !== 1) continue;
    add(pairs, r.slip.payee + "\u0000" + b.supplierId);
  }
  return [...pairs].map(([k, n]) => { const [payee, supplier] = k.split("\u0000"); return { payee, supplier, seen: n }; }).sort((a, b) => b.seen - a.seen || a.payee.localeCompare(b.payee));
}
