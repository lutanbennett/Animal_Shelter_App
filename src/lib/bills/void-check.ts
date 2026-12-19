/** The judgement voiding a bill and looking for lookalikes makes, as pure functions (#wrtst t2). */

export type VoidErrorKey = "reasonNeeded" | "notItself";

/** A void needs a reason, and a bill cannot be a duplicate of itself. The reason is stored trimmed. */
export function checkVoid(billId: string, reason: string, duplicateOf: string): { ok: true; reason: string; duplicateOf: string | null } | { ok: false; key: VoidErrorKey } {
  if (!reason.trim()) return { ok: false, key: "reasonNeeded" };
  if (duplicateOf === billId) return { ok: false, key: "notItself" };
  return { ok: true, reason: reason.trim(), duplicateOf: duplicateOf || null };
}

export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * The date window a lookalike search covers when the bill's day is unknown: from the period start to the end of the month or year
 * (or just the start), widened by three days either side.
 */
export function lookalikeWindow(precision: string, from: string): { gte: string; lte: string } {
  const to = precision === "month" ? addDays(from, 31) : precision === "year" ? addDays(from, 366) : from;
  return { gte: addDays(from, -3), lte: addDays(to, 3) };
}
