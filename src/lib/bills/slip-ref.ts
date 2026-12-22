// A slip's own bank transaction reference, tidied for comparing (#bphfl t16, 0590).
// MUST AGREE with public.normalize_slip_ref() in SQL: scripts/lib/slip-ref.test.mjs holds the two, and slip-parse.mjs's fixKbankId, together.
export function normalizeSlipRef(raw: string | null | undefined): string | null {
  let s = String(raw ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!s) return null;
  // Kbank: 12 digits, 3 letters, 4 to 6 characters; OCR reads 0 as O and 1 as I or L in the digit positions.
  if (/^[0-9OIL]{12}[A-Z]{3}[A-Z0-9]{4,6}$/.test(s)) {
    const fix = (x: string) => x.replace(/O/g, "0").replace(/[IL]/g, "1");
    s = fix(s.slice(0, 12)) + s.slice(12, 15) + fix(s.slice(15));
  }
  return s;
}

/** What the database says about a reference already held, as the screen needs it. A holder this login may not open carries no id, date or amount. */
export type SlipRefHolder = { kind: "waiting" | "bill" | "repayment"; id: string | null; mayOpen: boolean; date: string | null; amount: number | null; keptBothReason: string | null;
  /** Where Open it goes, set by the server only when this login holds the activity that destination page asks (never guessed on the client). */
  href?: string | null };
