// The invoice number a description states plainly (#invno t4). Pure. It never guesses: a number counts only when a LABEL
// names it ("Receipt No.", "Invoice no", "Tax invoice #", the Thai "เลขที่ใบเสร็จ"), and the thing after the label looks like a
// reference rather than a date, an amount, a phone number or a page number. Two different numbers on one row is ambiguous: the
// answer is "ambiguous", the row gets none, and the description is untouched either way.

// The label, then optional punctuation. A Thai label may put the number after "เลขที่" with no space.
const LABEL = String.raw`(?:(?:tax\s+)?(?:receipt|invoice|inv|bill)\s*(?:no\.?|number|num\.?|#)|ใบเสร็จ(?:รับเงิน)?\s*เลขที่|ใบกำกับภาษี\s*เลขที่|เลขที่\s*ใบเสร็จ|เลขที่\s*ใบกำกับภาษี)`;
const TOKEN = String.raw`([A-Za-z0-9][A-Za-z0-9\-/]{1,29})`;
const RE = new RegExp(String.raw`(?<![A-Za-z0-9])${LABEL}\s*[:.#]?\s*${TOKEN}(?![A-Za-z0-9\-/])(\.\d)?`, "giu");

/** Why a captured token is not a reference. Returns true when it must be ignored. */
function notAReference(tok, decimalTail) {
  if (decimalTail) return true; // "12.50": an amount
  if (!/\d/.test(tok)) return true; // a reference carries a digit; a word after "no." is not one
  const digits = tok.replace(/\D/g, "");
  if (tok.length < 3) return true; // "Receipt No. 2" is an item's number inside a list, not the document's
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(tok) || /^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(tok)) return true; // a date
  if (/^0\d{8,9}$/.test(tok) || /^\+?66\d{8,9}$/.test(tok)) return true; // a Thai phone number
  if (/^\d{4}$/.test(tok) && /^(?:19|20|25)\d\d$/.test(tok)) return true; // a bare year
  if (digits.length > 20) return true;
  return false;
}

/** { number, status } where status is "read" | "ambiguous" | "none". */
export function invoiceNumber(description) {
  const found = new Set();
  for (const m of String(description ?? "").matchAll(RE)) {
    const tok = m[1];
    if (notAReference(tok, m[2])) continue;
    found.add(tok);
  }
  if (found.size === 1) return { number: [...found][0], status: "read" };
  if (found.size > 1) return { number: "", status: "ambiguous" };
  return { number: "", status: "none" };
}

/** Rows that repeat a number for one supplier: how many rows, in how many groups. A repeat is counted, never refused. */
export function countRepeats(rows) {
  const seen = new Map();
  for (const r of rows) {
    if (!r.invoiceNumber || !r.supplierId) continue;
    const k = r.supplierId + "\u0000" + r.invoiceNumber.trim().toLowerCase();
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  let rowsRepeating = 0;
  let groups = 0;
  for (const n of seen.values()) if (n > 1) { rowsRepeating += n; groups++; }
  return { rowsRepeating, groups };
}
