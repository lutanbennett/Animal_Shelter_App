// A receipt line written as one sentence, split into the upload sheet's own boxes (#bagcs t4; the sheet's columns are #blimp t61):
// product, qty (packs), weight (pack size), unit, unit price, discount. Pure: no file, no database.
//   Document-first: the original wording is KEPT as the description, every split value is marked extracted (source: "extracted"), so a person's
//   own typed value is never overwritten and a later model re-run can tell the two apart. A sentence it cannot split is returned whole and
//   flagged, never guessed. Nothing is checked against ingredients here: that stays readDeliveryLine's job.
const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;
const toNumber = (s) => Number(String(s).replace(/,/g, ""));
const GROSS = new RegExp(String.raw`[;,]?\s*gross\s*(${NUM})(?:\s*less\s*(?:discounts?\s*)?(${NUM}))?\s*$`, "i");
const HEAD = /^(.*?)\s*(\d+(?:\.\d+)?)\s?(kg|ml|g|l)\b\s*(.*)$/i;
const LOT = new RegExp(String.raw`^x?\s*(\d+)\s*@\s*(${NUM})\s*(?:=\s*(${NUM}))?$`, "i");

const whole = (description, reason) => ({ split: false, flag: reason, description, lines: [] });

/**
 * Returns { split: true, description, lines: [{ product, qty, weight, unit, price, amount, source: "extracted" }], gross, discount }
 * or { split: false, flag, description, lines: [] }. A sentence splits only when its lots add up to the gross it states (or, with no gross, to `amount`).
 */
export function splitReceiptLine(description, amount = null) {
  const original = String(description ?? "");
  let body = original.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  let gross = null; let discount = 0;
  const g = GROSS.exec(body);
  if (g) { gross = toNumber(g[1]); discount = g[2] != null ? toNumber(g[2]) : 0; body = body.slice(0, g.index).trim(); }
  const h = HEAD.exec(body);
  if (!h || !h[1].trim()) return whole(original, "noSizeOrProduct");
  const lots = h[4].split(/,\s*(?=x?\s*\d+\s*@)/).map((q) => LOT.exec(q.trim()));
  if (lots.length < 1 || !h[4].trim() || lots.some((l) => !l)) return whole(original, "notLots");
  const rows = []; let sum = 0;
  for (const l of lots) {
    const qty = Number(l[1]); const price = toNumber(l[2]);
    if (!(qty > 0)) return whole(original, "nothingReceived");
    if (l[3] != null && Math.abs(toNumber(l[3]) - qty * price) > 1) return whole(original, "figuresDisagree");
    sum += qty * price;
    rows.push({ product: h[1].trim(), qty, weight: Number(h[2]), unit: h[3].toLowerCase(), price, amount: qty * price, source: "extracted" });
  }
  const paid = amount ?? (gross != null ? gross - discount : null);
  const against = gross ?? paid;
  if (against == null) return whole(original, "noFigureToCheck");
  if (Math.abs(sum - against) > 1) return whole(original, "figuresDisagree");
  if (gross != null && amount != null && Math.abs(gross - discount - amount) > 1) return whole(original, "figuresDisagree");
  return { split: true, description: original, lines: rows, gross: gross ?? sum, discount };
}

/** Counts for a dry run: how many descriptions split and how many were left whole, by flag. No wording or figure leaves. */
export function countSplits(descriptions) {
  const out = { split: 0, lines: 0, whole: 0, flags: {} };
  for (const [d, a] of descriptions) {
    const r = splitReceiptLine(d, a);
    if (r.split) { out.split++; out.lines += r.lines.length; } else { out.whole++; out.flags[r.flag] = (out.flags[r.flag] ?? 0) + 1; }
  }
  return out;
}
