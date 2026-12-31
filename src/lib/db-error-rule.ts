/**
 * Which database error messages are our own sentences, safe to show (#crshd t6).
 *
 * Our functions and triggers refuse with `raise exception` and one of the codes
 * below. Postgres uses some of the same codes for its own failures, whose
 * wording names tables, columns and constraints ("duplicate key value violates
 * unique constraint …", "permission denied for table …", "new row violates
 * row-level security policy …"), so those shapes are excluded.
 */
const OUR_CODES = new Set(["P0001", "P0002", "22023", "23001", "23505", "23514", "42501"]);
const POSTGRES_WORDING = /violates|permission denied|duplicate key|row-level security|\b(relation|column|constraint|function|schema|operator)\b|invalid input/i;

export function isDatabaseSentence(error: { code?: string; message?: string }): boolean {
  return !!error.code && OUR_CODES.has(error.code) && !!error.message && !POSTGRES_WORDING.test(error.message);
}
