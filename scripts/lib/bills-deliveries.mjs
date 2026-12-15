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

/**
 * Reads one bill line. ingredients: Map<lower-cased name, { id, unit }>. Returns
 *   { status: "delivered", ingredient, ingredientId, quantity }  quantity is in the ingredient's own unit
 *   { status: "ambiguous", reason }                                  a reading was attempted and could not be trusted
 *   { status: "noIngredient" }                                       the name matches nothing on the map, or the ingredient is not held
 */
export function readDeliveryLine(description, amount, map, ingredients) {
  const text = String(description ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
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
  const target = held.missing ? [family, factor] : UNIT[String(held.unit ?? "").trim().toLowerCase()];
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
  };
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
      const r = readDeliveryLine(l.description, l.amount, map, ingredients);
      if (r.status === "delivered") {
        const row = lineRows[k];
        const usable = e.p_bill.supplier_id && e.p_bill.date_precision === "day" && e.p_bill.bill_date && row && !row.account_id;
        if (!usable) return bump(cat, "notRead");
        delivered.push({ position: k + 1, diet_type_id: r.ingredientId, quantity: r.quantity, kind_id: row.kind_id });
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
export function deliverySql(entries) {
  if (!entries.some((e) => e.deliveries)) return "";
  return `
    t := x -> 'deliveries';
    if t is not null then
      insert into public.stock_deliveries (received_at, supplier_id, bill_date, kind_id)
      values (((x -> 'p_bill' ->> 'bill_date') || ' 12:00 Asia/Bangkok')::timestamptz, (x -> 'p_bill' ->> 'supplier_id')::uuid,
              (x -> 'p_bill' ->> 'bill_date')::date, ((t -> 0) ->> 'kind_id')::uuid)
      returning id into d;
      for r in select value from jsonb_array_elements(t) loop
        insert into public.stock_receipts (item_kind, diet_type_id, quantity, delivery_id, supplier_id, note)
        values ('diet_type', (r ->> 'diet_type_id')::uuid, (r ->> 'quantity')::numeric, d, (x -> 'p_bill' ->> 'supplier_id')::uuid, 'Loaded from the bills upload')
        returning id into rid;
        update public.bill_lines set stock_receipt_id = rid where bill_id = v and position = (r ->> 'position')::int and not is_unallocated;
      end loop;
    end if;`;
}
