// The pure reading of a pack off a bill line's description ("Lucky Dog 20kg x 7"), shared by the bills loader
// (scripts/lib/bills-deliveries.mjs) and the bill form's typed suggestion (#bagcs t3). No database, no prices.
// The unit table and the pack label are the loader's own, moved here so the two cannot drift.

/** Unit -> [family, size in the family's base (g or ml)]. */
/** @type {Record<string, [string, number]>} */
export const UNIT = { g: ["weight", 1], kg: ["weight", 1000], ml: ["volume", 1], l: ["volume", 1000] };

/** The label a pack is recorded under in stock_receipts.entered. */
export const packUnit = (size, unit) => `pack (${size} ${unit.toLowerCase()})`;

const HEAD = /^(.*?)\s*(\d+(?:\.\d+)?)\s?(kg|ml|g|l)\b\s*(?:x\s*)?(\d+)?\s*(?:x\s*)?$/i;

/**
 * "Lucky Dog 20kg x 7" -> { size: 20, unit: "kg", count: 7 }. A size with no count is one pack. Null when the description
 * carries no size or has words after it (a suggestion is only offered for a clean reading).
 */
export function readPackText(description) {
  const text = String(description ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const m = HEAD.exec(text);
  if (!m) return null;
  const size = Number(m[2]);
  const count = m[4] == null ? 1 : Number(m[4]);
  if (!(size > 0) || !(count > 0)) return null;
  return { size, unit: m[3].toLowerCase(), count };
}
