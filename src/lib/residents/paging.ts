/**
 * Paging for the Residents list (2026-12-19, #rsslo). Pure, so a test can reach it: list-view.ts
 * is server-only.
 */

/** Residents on one page of /residents. */
export const PAGE_SIZE = 50;

/** The API returns at most this many rows a request, and a short file looks complete. */
export const API_ROW_CEILING = 1000;

/** `?page=3`; anything else, or below 1, is page 1, so a stale link never errors. */
export function parsePage(raw: string | string[] | undefined): number {
  const n = typeof raw === "string" && /^\d{1,6}$/.test(raw) ? Number(raw) : 1;
  return n >= 1 ? n : 1;
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/** The 1-based first and last resident number on a page, for "51–100 of 212". */
export function pageRange(page: number, total: number): { from: number; to: number } {
  if (total === 0) return { from: 0, to: 0 };
  const from = (page - 1) * PAGE_SIZE + 1;
  return { from, to: Math.min(total, page * PAGE_SIZE) };
}

type Read = (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Every row, a request at a time. The export and the place sorts read the WHOLE filtered list through
 * this: never from one unranged call, which the API would cut at 1000 without a word. A failed read throws.
 */
export async function readAllRows<T>(read: Read, ceiling: number = API_ROW_CEILING): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + ceiling - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < ceiling) return out;
  }
}
