// The description splitter (#blimp t27): one receipt's Description text -> the bill's lines, where the text really is a list of items.
// Pure. Used by scripts/bills-import-convert.mjs, which writes the lines into the <out>.lines.csv sidecar that load-bills.mjs reads.
// docs/decisions/2026-12-13-bills-description-splitter.md records the rules and why. THE TEXT IS FINANCIAL: nothing here prints any.
//
// The rules, each measured on the shelter's file (2026-12-12) or set by Lutan:
//   - By CATEGORY. Only the five where a separator really divides items. A utility bill's commas carry the month and the meter
//     faces, and Fuel and Police protection are one payment each with a comma in the wording: those get no lines, ever.
//   - A line takes a money figure only where the text gives one for that item ("= 1,240", a figure ending the item, "1 @ 38").
//     A line with no figure gets NO amount (blank is "not priced"; 0 would say "free").
//   - Lines never add up to more than the bill. A receipt whose items add up to more (a discount taken off the whole) keeps its
//     lines with no amounts at all, rather than any figure being bent to fit. save_bill() makes the Unallocated line for the rest.
//   - The bill's note keeps the full original text (the converter does not touch it), so a wrong guess here loses nothing.

/** Their categories whose descriptions are lists of items. Everything else (Bills, Fuel, Police protection, Unclassified) is never split. */
export const SPLIT_CATEGORIES = new Set(["Meds & medical supplies", "Food supplies", "Building & hardware", "General supplies", "Vehicle"]);

/** A figure as receipts write it: 1,240 / 1240 / 1,240.00 / 80.5. */
const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;
const toNumber = (s) => Number(s.replace(/,/g, ""));

/** A piece that is not an item but an adjustment, a total, or a remark about the slip: dropped from the lines (still in the note). */
const NOT_AN_ITEM = /^(?:sub-?\s?total|grand total|total|gross|net|less|minus|discount|member|rounding|round|vat|incl\b|including|allowance|paid|change|cash|deposit|plus \d|date:|slip|rest illegible|tax invoice|receipt total)/i;

/** Splits on `sep` where it stands outside brackets. */
function splitOutside(text, sep) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    else if (depth === 0 && text.startsWith(sep, i)) {
      out.push(text.slice(from, i));
      from = i + sep.length;
      i += sep.length - 1;
    }
  }
  out.push(text.slice(from));
  return out.map((p) => p.trim()).filter(Boolean);
}

/**
 * One level of list inside a piece: ", " (never inside 1,240, which has no space), " + ", " / " (never cat/dog, which has none).
 * A level is used only when every part has its own "=" or none has one: "hospital 200, lab 1,900 = 2,100" is ONE receipt with one
 * total, and splitting it would count the 200 twice.
 */
function splitList(piece, levels = [", ", " + ", " / "]) {
  const [sep, ...deeper] = levels;
  if (!sep) return [piece];
  // A remark ("paid by card") is not a part: it neither blocks a split nor becomes a line.
  const parts = splitOutside(piece, sep).filter((p) => !NOT_AN_ITEM.test(p));
  if (parts.length < 2) return parts.length ? splitList(parts[0], deeper) : [];
  const eq = parts.filter((p) => /=/.test(p)).length;
  const own = parts.filter((p) => /=/.test(p) || ONE_OF.test(p)).length; // "1 x 45.00" is its own total too
  if (eq !== 0 && own !== parts.length) {
    // Mixed (#blimp t48): some parts carry their own total, the rest do not. The totalled parts are the items; the rest is left to the
    // remainder save_bill makes. But a totalled part whose figure is its own pre-"=" figure plus the bare figures of the unpriced parts
    // is a receipt total ("hospital 200, lab 1,900 = 2,100"): one line, or the 200 would count twice.
    if (own < 2 || isReceiptTotal(parts)) return [piece];
    return parts.filter((p) => /=/.test(p) || ONE_OF.test(p)).flatMap((p) => splitList(p, deeper));
  }
  return parts.flatMap((p) => splitList(p, deeper));
}

/** True where a "=" figure equals the unpriced parts' trailing figures plus its own figure before the "=": a total, not an item. */
function isReceiptTotal(parts) {
  const tail = new RegExp(String.raw`(${NUM})$`);
  const eqTail = new RegExp(String.raw`(${NUM})\s*=\s*(${NUM})$`);
  const bare = parts.filter((p) => !/=/.test(p) && !ONE_OF.test(p)).map((p) => tail.exec(p.trim()));
  if (bare.some((m) => !m)) return false;
  const others = bare.reduce((n, m) => n + Math.round(toNumber(m[1]) * 100), 0);
  return parts.filter((p) => /=/.test(p)).some((p) => {
    const m = eqTail.exec(p.trim());
    return m && Math.round(toNumber(m[1]) * 100) + others === Math.round(toNumber(m[2]) * 100);
  });
}

/** "1 @38", "1 x 620.00", at the end: one of a thing at that price. */
const ONE_OF = new RegExp(String.raw`(?:^|\s)1\s*[x×@]\s*(${NUM})$`, "i");

/** The money figure an item's own words give it, or null. Never quantity x price worked out, except a quantity of exactly 1. */
export function itemAmount(text) {
  const t = text.trim();
  // The figure after the last "=": "20 bags @62 = 1,240", "@550=6600", "= 2,100 (15:39)".
  const eqs = [...t.matchAll(new RegExp(String.raw`=\s*(${NUM})(?![\d,]*\s*(?:%|kg|g|ml|l)\b)`, "gi"))];
  if (eqs.length) return toNumber(eqs[eqs.length - 1][1]);
  const one = ONE_OF.exec(t);
  if (one) return toNumber(one[1]);
  // A figure that ends the item, standing alone: "Vet fee 80", "lab 1,900", "line 1 400.00". Not a price each ("@ 70", "x 7.00"),
  // not a receipt or reference number ("No. 967376", "#12"), and not the only word (a bare number is not an item).
  const end = new RegExp(String.raw`(^|.*?)(\S+)\s+(${NUM})$`).exec(t);
  if (end && !/[@x×#]$/i.test(end[2]) && !/^no\.?$/i.test(end[2]) && /\p{L}/u.test(end[1] + end[2])) return toNumber(end[3]);
  return null;
}

/** The word the converter writes in the lines sidecar's "kind" column: the Discount cost type's label (0543). */
export const DISCOUNT_KIND = "Discount";
const DISCOUNT_WORD = /\b(?:less|minus|discounts?)\b|ส่วนลด/gi;
const cents = (n) => Math.round(n * 100);

/** The money figures written after each discount word, up to the next one, a ";", an "=" or a sentence end. A rate (5%) and "4-for-100" are not money. */
function statedDiscounts(text) {
  const at = [...text.matchAll(DISCOUNT_WORD)];
  const out = [];
  at.forEach((m, i) => {
    const seg = text.slice(m.index + m[0].length, at[i + 1]?.index).split(/;|=|\.\s/)[0];
    for (const n of seg.matchAll(new RegExp(String.raw`(?<![\d.,@])(${NUM})(?![\d%]|[.,]\d|\s*%|-for-)`, "g"))) out.push(cents(toNumber(n[1])));
  });
  return out;
}

/**
 * The discount taken off the whole bill, as a positive figure, or null. Never computed on faith: the items must come to more than the
 * bill, the text must speak of a discount, and the receipt's own words must confirm the difference, either as the discount figure (or
 * figures adding to it, give or take the rounding the receipt names) or as a gross or subtotal equal to what the items add to.
 */
export function wholeBillDiscount(text, sum, total) {
  const diff = cents(sum) - cents(Number(total));
  if (diff <= 0 || !new RegExp(DISCOUNT_WORD.source, "i").test(text)) return null;
  const stated = statedDiscounts(text);
  const gross = [...text.matchAll(new RegExp(String.raw`\b(?:gross|sub-?total|total)\b[^\d;]{0,12}(${NUM})`, "gi"))].map((m) => cents(toNumber(m[1])));
  const all = stated.reduce((a, b) => a + b, 0);
  // "less 107.50 and 48, rounding +0.50": the rounding is one of the figures read, and it may count either way or not at all.
  const rounding = [...text.matchAll(new RegExp(String.raw`rounding\s*[+-]?\s*(${NUM})|(${NUM})\s+rounding`, "gi"))].map((m) => cents(toNumber(m[1] ?? m[2])));
  const confirmed = stated.includes(diff) || all === diff || rounding.some((x) => all - x === diff || all - 2 * x === diff) || gross.includes(cents(sum));
  return confirmed ? diff / 100 : null;
}

/**
 * The lines a description gives, or null when it should stay one line (not a split category, or fewer than two items).
 * Returns { lines: [{ description, amount }], unpriced: bool } where unpriced = the items' figures added up to more than the bill
 * (or one was over it) and were all left off.
 */
export function splitDescription(description, category, total) {
  if (!SPLIT_CATEGORIES.has(category)) return null;
  let text = (description ?? "").trim();
  if (!text) return null;
  // A remark the person typing added about the date belongs to no item.
  text = text.replace(/\.?\s*\bDate:.*$/is, "").trim();
  // A label before the list ("Dog Canyon: hospital fee 200; lab 400", "pet X, owner Y: line 1 ...") names the subject, not an item.
  // Only a label ahead of the first semicolon: a later "Receipt No. 2, Blackie: ..." is inside an item and stays.
  const colon = text.indexOf(": ");
  const semi = text.indexOf(";");
  if (colon > 0 && (semi < 0 || colon < semi)) text = text.slice(colon + 2).trim();
  // So does a heading with no figure in it ahead of " - " ("Animal feed, cat litter and dog food - Lucky Dog ... = 14,400").
  const dash = /^([^\d=;:]{1,80}?) - (?=\S)/u.exec(text);
  if (dash) text = text.slice(dash[0].length).trim();
  // Semicolons separate whole items; a piece then splits further only by the "=" rule in splitList.
  const pieces = splitOutside(text, ";").flatMap((p) => splitList(p));
  const items = pieces.filter((p) => !NOT_AN_ITEM.test(p) && /\p{L}/u.test(p));
  if (!items.length) return null;
  const lines = items.map((d) => ({ description: d, amount: itemAmount(d) }));
  const priced = lines.reduce((n, l) => n + (l.amount ?? 0), 0);
  // A discount off the whole is its own minus line, so the items keep their figures (#bdisc t5). A line's VAT stays unset (t4).
  const off = lines.every((l) => l.amount != null) ? wholeBillDiscount(description ?? "", priced, total) : null;
  if (off !== null) return { lines: [...lines, { description: DISCOUNT_KIND, amount: -off, kind: DISCOUNT_KIND }], unpriced: false };
  if (items.length < 2) return null;
  // Satang, so 0.1 + 0.2 never reads as over.
  const over = Math.round(priced * 100) > Math.round(Number(total) * 100);
  if (over) for (const l of lines) l.amount = null;
  return { lines, unpriced: over };
}
