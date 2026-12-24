// The upload's stock deliveries (#blimp t49): a bill LINE's description -> the ingredient it bought and how much, where the reading is
// unambiguous. Pure; no database. docs/decisions/2026-12-15-upload-stock-deliveries.md records the rules and why.
//
// THE TRANSLATION IS DATA, NOT CODE. It is a two-column file (alias, ingredient) that the loader reads with --ingredients. The aliases are
// words out of the shelter's real descriptions, so the real file lives in .local/ like the supplier map and is never committed; only a
// made-up one is, in the tests. The same file is what inline document reading will need (z04wr), so it is a named asset with its own reader.
//
// UNAMBIGUOUS means ALL of these hold, and any one failing leaves the line as a plain bill line (a wrong delivery moves stock that
// somebody later counts against the shelf, so none is better than a guess):
//   1. the line's name part matches exactly one ingredient (the longest alias wins; two different ingredients on equal footing is ambiguous);
//   2. the ingredient already exists, and its unit is a weight or volume the line's unit converts to (g, kg, ml, l);
//   3. the line is "<name> <size><unit> [x]<count> @<price> [= <total>]" or the loose "<name> <weight><unit> @<price> [= <total>]",
//      with nothing else in the way;
//   4. count x price equals the line's own total and/or the bill line's amount, to within one baht. With neither figure there is
//      nothing to check the reading against, so it is not read.
// A delivery adds NO money: the bill line is the expense, so the receipt carries no cost and the delivery header no amount.

import { parseCsv } from "./csv.mjs";

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;
const toNumber = (s) => Number(String(s).replace(/,/g, ""));
const UNIT = { g: ["weight", 1], kg: ["weight", 1000], ml: ["volume", 1], l: ["volume", 1000] };

/**
 * What an ingredient's PURCHASE SIZES say about weight or volume, for an ingredient counted in something else (dry kibble in cups, bought as
 * "20KG = 200 cups"). rows: [{ unit, base_units_per }] from item_unit_conversions. A size whose label is a weight or volume ("20KG", "10 kg", "Kg")
 * gives grams (or ml) per counting unit: 20 x 1000 / 200 = 100 g per cup. Sizes that disagree by more than 1% give nothing for that family
 * (a conversion the shelter has not made consistent is not one we may guess from). Returns { weight?, volume? }, each [family, grams or ml per counting unit].
 */
export function purchaseSizeConversions(rows) {
  const found = { weight: [], volume: [] };
  const counts = {};
  for (const r of rows ?? []) {
    const label = String(r.unit ?? "").trim().toLowerCase();
    if (COUNT[label] && Number(r.base_units_per) > 0) { (counts[COUNT[label]] ??= []).push(Number(r.base_units_per)); continue; } // "Each = 1 portion"
    const m = /^\s*(\d+(?:\.\d+)?)?\s*(kg|g|ml|l|litre|liter)\s*$/i.exec(String(r.unit ?? ""));
    const per = Number(r.base_units_per);
    if (!m || !(per > 0)) continue;
    const word = m[2].toLowerCase();
    const [family, factor] = UNIT[word === "litre" || word === "liter" ? "l" : word];
    found[family].push(((m[1] ? Number(m[1]) : 1) * factor) / per);
  }
  const out = {};
  for (const family of ["weight", "volume"]) {
    const v = found[family];
    if (v.length && v.every((x) => Math.abs(x - v[0]) / v[0] <= 0.01)) out[family] = [family, v[0]];
  }
  for (const [word, v] of Object.entries(counts)) {
    if (v.every((x) => Math.abs(x - v[0]) / v[0] <= 0.01)) (out.counts ??= {})[word] = v[0]; // counting-unit words: how many base units one of them is
  }
  return out;
}

/** The [family, grams-or-ml per counting unit] an ingredient is read in for a sheet unit of that family: its own unit, else its purchase sizes. */
function targetFor(held, family, own) {
  if (own && own[0] === family) return own;
  return held?.conv?.[family] ?? null;
}

/** "<map>.csv": alias, ingredient (header row required). Returns [{ alias, ingredient }], aliases lower-cased and trimmed. */
export function readIngredientMap(text) {
  const [head, ...rows] = parseCsv(text);
  const names = (head ?? []).map((h) => h.trim().toLowerCase());
  if (names[0] !== "alias" || names[1] !== "ingredient") throw new Error(`the ingredient map must have the columns alias, ingredient (found: ${names.join(", ")})`);
  const out = [];
  for (const r of rows) {
    const alias = (r[0] ?? "").trim().toLowerCase();
    const ingredient = (r[1] ?? "").trim();
    if (alias && ingredient) out.push({ alias, ingredient });
  }
  return out;
}

/**
 * Confirmed aliases from stock_item_names ([{ alias, ingredient }], #lrnnm t6) first, then the file's map for any alias the table does not hold.
 * Tidied alike (lower-cased, trimmed) so a table alias wins over the same file alias. Returns null when both are empty.
 */
export function mergeConfirmedAliases(confirmed, fileMap) {
  const out = []; const seen = new Set();
  for (const m of [...(confirmed ?? []), ...(fileMap ?? [])]) {
    const alias = String(m.alias ?? "").trim().toLowerCase();
    if (!alias || seen.has(alias)) continue;
    seen.add(alias);
    out.push({ alias, ingredient: m.ingredient });
  }
  return out.length ? out : null;
}

/** The ingredient a name part names: the longest matching alias, or why not. */
export function matchIngredient(name, map) {
  const n = name.toLowerCase();
  const hits = map.filter((m) => n.includes(m.alias));
  if (hits.length === 0) return { ok: false, reason: "noIngredient" };
  const longest = Math.max(...hits.map((h) => h.alias.length));
  const names = new Set(hits.filter((h) => h.alias.length === longest).map((h) => h.ingredient.toLowerCase()));
  if (names.size > 1) return { ok: false, reason: "twoIngredients" };
  return { ok: true, ingredient: hits.find((h) => h.alias.length === longest).ingredient };
}

const SHAPE = new RegExp(String.raw`^(.*?)\s*(\d+(?:\.\d+)?)\s?(kg|ml|g|l)\b(.*?)@\s*(${NUM})\s*(?:=\s*(${NUM}))?\s*$`, "i");

const GROSS_TAIL = new RegExp(String.raw`[;,]?\s*gross\s*(${NUM})(?:\s*less\s*(?:discounts?\s*)?(${NUM}))?\s*$`, "i");
const HEAD = /^(.*?)\s*(\d+(?:\.\d+)?)\s?(kg|ml|g|l)\b\s*(.+)$/i;
const LOT = new RegExp(String.raw`^x?\s*(\d+)\s*@\s*(${NUM})\s*(?:=\s*(${NUM}))?$`, "i");
/** The label a pack is recorded under in stock_receipts.entered (the delivery screen uses the shelter's own unit name; a loader cannot know it). */
const packUnit = (size, unit) => `pack (${size} ${unit.toLowerCase()})`;

/**
 * Several lots of one size on one line: "<name> 400 g 6 @35 = 210, 8 @35 = 280; gross 980 less discounts 315". Accepted only when the lots add up to
 * the stated gross (or, with no gross stated, to the bill line amount) and gross less discounts is the amount paid. Null = not this shape.
 */
function readLots(text, amount, map, ingredients) {
  if ((text.match(/@/g) ?? []).length < 2) return null;
  let body = text; let gross = null; let discount = 0;
  const g = GROSS_TAIL.exec(body);
  if (g) { gross = toNumber(g[1]); discount = g[2] != null ? toNumber(g[2]) : 0; body = body.slice(0, g.index).trim(); }
  const h = HEAD.exec(body);
  if (!h) return null;
  const lots = h[4].split(/,\s*(?=x?\s*\d+\s*@)/).map((q) => LOT.exec(q.trim()));
  if (lots.length < 2 || lots.some((l) => !l)) return null;
  const found = matchIngredient(h[1], map);
  if (!found.ok) return found.reason === "noIngredient" ? { status: "noIngredient" } : { status: "ambiguous", reason: found.reason };
  const held = ingredients.get(found.ingredient.toLowerCase()) ?? { id: null, unit: null, missing: true };
  const size = Number(h[2]);
  const [family, factor] = UNIT[h[3].toLowerCase()];
  const target = held.missing ? [family, factor] : targetFor(held, family, UNIT[String(held.unit ?? "").trim().toLowerCase()]);
  if (!target || target[0] !== family) return { status: "ambiguous", reason: "unitMismatch" };
  if (!(size > 0)) return { status: "ambiguous", reason: "nothingReceived" };
  let packs = 0; let sum = 0;
  for (const l of lots) {
    const n = Number(l[1]); const price = toNumber(l[2]);
    if (!(n > 0)) return { status: "ambiguous", reason: "nothingReceived" };
    if (l[3] != null && Math.abs(toNumber(l[3]) - n * price) > 1) return { status: "ambiguous", reason: "figuresDisagree" };
    packs += n; sum += n * price;
  }
  const paid = amount ?? (gross != null ? gross - discount : null);
  const against = gross ?? paid;
  if (against == null) return { status: "ambiguous", reason: "noFigureToCheck" };
  if (Math.abs(sum - against) > 1) return { status: "ambiguous", reason: "figuresDisagree" };
  if (gross != null && amount != null && Math.abs(gross - discount - amount) > 1) return { status: "ambiguous", reason: "figuresDisagree" };
  if (held.missing) return { status: "noIngredient", wouldDeliverIfHeld: true };
  const each = (size * factor) / target[1];
  return {
    status: "delivered", ingredient: found.ingredient, ingredientId: held.id,
    quantity: Math.round(packs * each * 1000) / 1000,
    packs, gross: sum, paid: paid ?? sum,
    entered: [{ quantity: packs, unit: packUnit(size, h[3]), factor: each }],
  };
}

/**
 * Reads one bill line. ingredients: Map<lower-cased name, { id, unit }>. Returns
 *   { status: "delivered", ingredient, ingredientId, quantity }  quantity is in the ingredient's own unit
 *   { status: "ambiguous", reason }                                  a reading was attempted and could not be trusted
 *   { status: "noIngredient" }                                       the name matches nothing on the map, or the ingredient is not held
 */
export function readDeliveryLine(description, amount, map, ingredients) {
  const text = String(description ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const lots = readLots(text, amount, map, ingredients);
  if (lots) return lots;
  const m = SHAPE.exec(text);
  if (!m) {
    // Nothing quantity-shaped to read: still say whether the name is a known ingredient, so the counts show what a better reading would buy.
    return matchIngredient(text, map).ok ? { status: "ambiguous", reason: "noQuantity" } : { status: "noIngredient" };
  }
  const found = matchIngredient(m[1], map);
  if (!found.ok) return found.reason === "noIngredient" ? { status: "noIngredient" } : { status: "ambiguous", reason: found.reason };
  const held = ingredients.get(found.ingredient.toLowerCase()) ?? { id: null, unit: null, missing: true };
  const size = Number(m[2]);
  const [family, factor] = UNIT[m[3].toLowerCase()];
  // An ingredient the shelter does not hold yet is judged on the rest first, so the counts say what holding it would buy.
  const target = held.missing ? [family, factor] : targetFor(held, family, UNIT[String(held.unit ?? "").trim().toLowerCase()]);
  if (!target || target[0] !== family) return { status: "ambiguous", reason: "unitMismatch" };
  const tail = m[4].replace(/x/gi, " ").trim();
  let count = 1;
  if (tail !== "") {
    if (!/^\d+$/.test(tail)) return { status: "ambiguous", reason: "wordsInTheWay" };
    count = Number(tail);
  }
  if (!(size > 0) || !(count > 0)) return { status: "ambiguous", reason: "nothingReceived" };
  const price = toNumber(m[5]);
  const total = m[6] != null ? toNumber(m[6]) : null;
  const worked = count * (tail === "" ? size : 1) * price;
  // Packs: count x price. Loose weight ("5.94 kg @88"): size x price. Either way it must reproduce a figure the line states.
  const stated = [total, amount].filter((v) => v != null);
  if (stated.length === 0) return { status: "ambiguous", reason: "noFigureToCheck" };
  if (stated.some((v) => Math.abs(v - worked) > 1)) return { status: "ambiguous", reason: "figuresDisagree" };
  if (held.missing) return { status: "noIngredient", wouldDeliverIfHeld: true };
  return {
    status: "delivered",
    ingredient: found.ingredient,
    ingredientId: held.id,
    quantity: Math.round(((count * size * factor) / target[1]) * 1000) / 1000,
    // Packs of a stated size are kept as packs (the delivery screen's "entered"); loose weight has no pack to keep.
    ...(tail === "" ? {} : { packs: count, entered: [{ quantity: count, unit: packUnit(size, m[3]), factor: (size * factor) / target[1] }] }),
  };
}

/** The unit families a sheet line's unit and an ingredient's unit are compared in: a weight or volume converts, a count unit must be the same word. */
const FAMILY = { g: ["weight", 1], kg: ["weight", 1000], ml: ["volume", 1], l: ["volume", 1000] };
const COUNT = { can: "can", cans: "can", ea: "ea", each: "ea", pc: "ea", pcs: "ea", piece: "ea", pieces: "ea", tablet: "tablet", tablets: "tablet", tab: "tablet", tabs: "tablet" };
const unitKey = (u) => { const t = String(u ?? "").trim().toLowerCase().replace(/\./g, ""); return t === "litre" || t === "liter" ? "l" : t; };

/**
 * A line the SHEET marked with a product (#blimp t61): the reading is the person's, so nothing is parsed out of the description.
 *   line { product, qty?, weight?, unit? }; qty = how many, weight = the size of each; with a weight unit and both, the quantity is qty x weight,
 *   with only a weight it is the weight, with only a qty it is the qty (in that unit). A count unit (can, ea, tablet) takes qty (or weight).
 * The product names an ingredient exactly (case aside), or through the ingredient map's aliases when one is given.
 * Returns { status: "delivered", ingredient, ingredientId, quantity } | { status: "ambiguous", reason } | { status: "noIngredient" }.
 */
export function readSheetDelivery(line, map, ingredients) {
  const name = String(line.product ?? "").trim();
  let ingredient = ingredients.has(name.toLowerCase()) ? name : null;
  if (!ingredient && map?.length) { const m = matchIngredient(name, map); if (m.ok) ingredient = m.ingredient; else if (m.reason === "twoIngredients") return { status: "ambiguous", reason: "twoIngredients" }; }
  if (!ingredient) return { status: "noIngredient" };
  const held = ingredients.get(ingredient.toLowerCase());
  if (!held) return { status: "noIngredient" };
  const qty = line.qty != null && line.qty !== "" ? Number(line.qty) : null;
  const weight = line.weight != null && line.weight !== "" ? Number(line.weight) : null;
  const u = unitKey(line.unit);
  const target = unitKey(held.unit);
  let amount;
  if (u in FAMILY) {
    amount = qty != null && weight != null ? qty * weight : weight ?? qty;
    const t = targetFor(held, FAMILY[u][0], FAMILY[target]);
    if (!t) return { status: "ambiguous", reason: "unitMismatch" };
    if (!(amount > 0)) return { status: "ambiguous", reason: "nothingReceived" };
    return { status: "delivered", ingredient, ingredientId: held.id, quantity: Math.round(((amount * FAMILY[u][1]) / t[1]) * 1000) / 1000 };
  }
  const word = COUNT[u] ?? u;
  let each = 1;
  if (!word || (COUNT[target] ?? target) !== word) {
    each = held.conv?.counts?.[word] ?? 0; // the ingredient's own purchase size for that word ("Each = 1 portion")
    if (!each) return { status: "ambiguous", reason: "unitMismatch" };
  }
  amount = qty ?? weight;
  if (!(amount > 0)) return { status: "ambiguous", reason: "nothingReceived" };
  return { status: "delivered", ingredient, ingredientId: held.id, quantity: Math.round(amount * each * 1000) / 1000 };
}

/**
 * Attaches the deliveries to the loader's entries (billEntries' output, in the order of `good`) and returns the counts by category.
 * Only a bill with a DAY date and a named supplier gets one: a delivery needs the day it arrived, and a split line's account (a bill
 * with no supplier) already holds its one subject. `lines` is the sidecar map, `ingredients` the shelter's ingredient list.
 */
export function planDeliveries(good, entries, lines, map, ingredients) {
  const byCategory = {};
  const bump = (cat, key) => {
    byCategory[cat] ??= { delivered: 0, ambiguous: 0, noIngredient: 0, notRead: 0 };
    byCategory[cat][key]++;
  };
  const ambiguousReasons = {};
  let wouldIfHeld = 0;
  good.forEach((g, i) => {
    const cat = g.kindLabel ?? "unknown";
    const split = g.remainder ? null : lines.get(g.line);
    const e = entries[i];
    const lineRows = e.p_lines ?? [];
    if (!split?.length) {
      // An unsplit bill is one line for the whole text: not read as a delivery, as one reading cannot be checked against separate items.
      return;
    }
    const delivered = [];
    split.forEach((l, k) => {
      const r = l.product ? readSheetDelivery(l, map, ingredients) : map.length ? readDeliveryLine(l.description, l.amount, map, ingredients) : { status: "noIngredient" };
      if (r.status === "delivered") {
        const row = lineRows[k];
        const usable = e.p_bill.supplier_id && e.p_bill.date_precision === "day" && e.p_bill.bill_date && row && !row.account_id;
        if (!usable) return bump(cat, "notRead");
        delivered.push({ position: k + 1, diet_type_id: r.ingredientId, quantity: r.quantity, kind_id: row.kind_id, ...(r.entered ? { entered: r.entered } : {}) });
        bump(cat, "delivered");
      } else if (r.status === "ambiguous") {
        ambiguousReasons[r.reason] = (ambiguousReasons[r.reason] ?? 0) + 1;
        bump(cat, "ambiguous");
      } else {
        bump(cat, "noIngredient");
        if (r.wouldDeliverIfHeld) wouldIfHeld++;
      }
    });
    if (delivered.length) e.deliveries = delivered;
  });
  return { byCategory, ambiguousReasons, wouldDeliverIfTheIngredientWereHeld: wouldIfHeld, billsWithDeliveries: entries.filter((e) => e.deliveries).length, deliveries: entries.reduce((n, e) => n + (e.deliveries?.length ?? 0), 0) };
}

/**
 * The SQL that records a bill's deliveries, run inside loadSql's loop right after save_bill() made the bill `v`: one header for the bill,
 * one receipt per delivered line, and the line pointed at its receipt. No cost on the receipt and no amount on the header: the bill line is the money.
 * Returns the plpgsql to splice in (empty text when the entries carry none, so a load without --ingredients is byte-for-byte what it was).
 */
export function deliverySql(entries, zone = "Asia/Bangkok") {
  if (!entries.some((e) => e.deliveries)) return "";
  const zq = `'${String(zone).replace(/'/g, "''")}'`;
  return `
    t := x -> 'deliveries';
    if t is not null then
      insert into public.stock_deliveries (received_at, supplier_id, bill_date, kind_id)
      values ((((x -> 'p_bill' ->> 'bill_date') || ' 12:00')::timestamp at time zone ${zq}), (x -> 'p_bill' ->> 'supplier_id')::uuid,
              (x -> 'p_bill' ->> 'bill_date')::date, ((t -> 0) ->> 'kind_id')::uuid)
      returning id into d;
      for r in select value from jsonb_array_elements(t) loop
        insert into public.stock_receipts (item_kind, diet_type_id, quantity, entered, delivery_id, supplier_id, note)
        values ('diet_type', (r ->> 'diet_type_id')::uuid, (r ->> 'quantity')::numeric, r -> 'entered', d, (x -> 'p_bill' ->> 'supplier_id')::uuid, 'Loaded from the bills upload')
        returning id into rid;
        update public.bill_lines set stock_receipt_id = rid where bill_id = v and position = (r ->> 'position')::int and not is_unallocated;
      end loop;
    end if;`;
}
