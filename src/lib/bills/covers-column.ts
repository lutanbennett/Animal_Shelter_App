/** The Covers column is drawn only in a table where at least one bill covers a month (#cvcol). */
export function showCoversColumn(rows: { covers_month?: string | null }[]): boolean {
  return rows.some((r) => !!r.covers_month);
}
