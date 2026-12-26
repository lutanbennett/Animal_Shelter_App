// Lutan's v3 slip-to-bill matches (#slgap t11). Pure: rows in, a plan out. No file, network or database here, so it is tested on invented rows only.
// Only the MATCH column counts. Shapes: "192" (one bill), "192 & 200" (one slip on several bills), "793 (Part)" (the slip pays part of the bill), blank.
// A bill is found by its hidden id (the bill-id column on the row carrying that bill number), never by the number alone.
import { slipTag } from "./slip-load.mjs";

export const SALARY_GROUP = /^pay\b/i; // the sheet's "Pay (...)" group holds salary slips; salaries stay out of the system

/** "192 & 200" -> { numbers:[192,200], part:false }; null when the text is not one of the known shapes (the caller lists it, never guesses). */
export function parseMatch(text) {
  const t = String(text ?? "").trim();
  if (!t) return { blank: true, numbers: [], part: false };
  const m = /^(\d+(?:\s*&\s*\d+)*)(\s*\(\s*part\s*\))?$/i.exec(t);
  if (!m) return null;
  return { blank: false, numbers: m[1].split("&").map((x) => Number(x.trim())), part: !!m[2] };
}

/** Shape name for the counts: "N", "N & N", "N (Part)", "blank", or "other". */
export function shapeOf(text) {
  const p = parseMatch(text);
  if (!p) return "other";
  if (p.blank) return "blank";
  return p.numbers.map(() => "N").join(" & ") + (p.part ? " (Part)" : "");
}

/**
 * rows: [{ group, slipMd5, slipAmount, slipRef, match, billNo, billId }] one per sheet row (slip side and/or bill side).
 * Returns { slips: [{ md5, ref, amount, group, billNos, part, billIds }], unreadable: [{ md5, reason }], shapes }.
 */
export function readSheet(rows) {
  const idOf = new Map();
  for (const r of rows) if (r.billNo !== "" && r.billNo != null && r.billId) idOf.set(Number(r.billNo), r.billId);
  const shapes = {}, slips = [], unreadable = [], skipped = { salary: 0 };
  for (const r of rows) {
    if (!r.slipMd5) continue;
    const sh = shapeOf(r.match);
    shapes[sh] = (shapes[sh] ?? 0) + 1;
    const p = parseMatch(r.match);
    if (!p) { unreadable.push({ md5: r.slipMd5, reason: "match text is not a known shape" }); continue; }
    if (p.blank) continue;
    if (SALARY_GROUP.test(String(r.group ?? "").trim())) { skipped.salary++; continue; }
    const billIds = p.numbers.map((n) => idOf.get(n));
    if (billIds.some((x) => !x) || new Set(p.numbers).size !== p.numbers.length) { unreadable.push({ md5: r.slipMd5, reason: "a bill number has no bill id on the sheet, or is repeated" }); continue; }
    slips.push({ md5: r.slipMd5, ref: r.slipRef || "", amount: Number(r.slipAmount), group: r.group, billNos: p.numbers, part: p.part, billIds });
  }
  const seen = new Set();
  const dup = slips.filter((s) => (seen.has(s.md5) ? true : (seen.add(s.md5), false)));
  if (dup.length) throw new Error("A slip appears twice in the MATCH column; fix the sheet before loading.");
  return { slips, unreadable, shapes, skipped };
}

/**
 * Plan the writes. billState: Map id -> { voided, amount }. heldByTag: Map slipTag -> Set of bill ids already carrying it.
 * heldRefOnly: Set of md5 whose reference is held by a file this loader did not tag (the app filed it).
 */
export function planMatchLoad({ slips, billState, heldByTag = new Map(), heldRefOnly = new Set() }) {
  const counts = { slips: slips.length, wouldFile: 0, rowsToWrite: 0, alreadyFiled: 0, skipped: {} };
  const skip = (why) => { counts.skipped[why] = (counts.skipped[why] ?? 0) + 1; };
  const loads = [];
  for (const s of slips) {
    if (s.billIds.some((id) => !billState.has(id))) { skip("a bill is not in this database"); continue; }
    if (s.billIds.some((id) => billState.get(id).voided)) { skip("a bill is voided"); continue; }
    const held = heldByTag.get(slipTag(s.md5));
    if (heldRefOnly.has(s.md5)) { counts.alreadyFiled++; continue; }
    if (held && held.size && ![...held].every((id) => s.billIds.includes(id))) { counts.alreadyFiled++; continue; } // filed elsewhere: left as it is
    const todo = s.billIds.filter((id) => !(held && held.has(id)));
    if (!todo.length) { counts.alreadyFiled++; continue; }
    counts.wouldFile++; counts.rowsToWrite += todo.length;
    const both = s.billIds.length > 1;
    for (const billId of todo) loads.push({ slip: s, billId, both });
  }
  return { loads, counts };
}

/** Does each group add up, both directions? A group = slips and bills joined by the matches. A (Part) group is reported apart: its slips are meant to fall short of the bill. */
export function checkGroups({ slips, billState }) {
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const add = (x) => { if (!parent.has(x)) parent.set(x, x); };
  for (const s of slips) { add(s.md5); for (const b of s.billIds) { add(b); parent.set(find(s.md5), find(b)); } }
  const groups = new Map();
  for (const s of slips) {
    const k = find(s.md5);
    const g = groups.get(k) ?? { slips: [], bills: new Set(), part: false };
    g.slips.push(s); s.billIds.forEach((b) => g.bills.add(b)); if (s.part) g.part = true;
    groups.set(k, g);
  }
  const cents = (n) => Math.round(Number(n) * 100);
  const out = { ok: 0, part: [], off: [] };
  for (const g of groups.values()) {
    const slipTotal = g.slips.reduce((a, s) => a + cents(s.amount), 0);
    const billTotal = [...g.bills].reduce((a, id) => a + cents(billState.get(id)?.amount ?? 0), 0);
    const row = { slipMd5s: g.slips.map((s) => s.md5), billIds: [...g.bills], slipTotal: slipTotal / 100, billTotal: billTotal / 100 };
    if (slipTotal === billTotal) out.ok++;
    else if (g.part && slipTotal < billTotal) out.part.push(row);
    else out.off.push(row);
  }
  return out;
}
