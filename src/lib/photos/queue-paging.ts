/**
 * Paging for Photos to approve. Every photo drawn is its own request, and each request makes the database decide whether this
 * login may see that file, so drawing the whole queue at once (324 project photos on 2027-01-02) took the live site down.
 * Pure, so a test can reach it.
 */

/** Photos on one page of a queue, at most (Lutan, 2027-01-02). */
export const QUEUE_PAGE_SIZE = 20;

/** Each tab keeps its own page in the address, so switching tabs or saving never moves another tab. */
export const queuePageParam = (tab: string): string => `${tab}Page`;

export function queuePageCount(total: number): number {
  return Math.max(1, Math.ceil(total / QUEUE_PAGE_SIZE));
}

/** The page to draw: anything unreadable is page 1, and past the end (the last photo there was just approved) is the last page. */
export function queuePage(raw: string | string[] | undefined, total: number): number {
  const n = typeof raw === "string" && /^\d{1,6}$/.test(raw) ? Number(raw) : 1;
  return Math.min(Math.max(1, n), queuePageCount(total));
}

/** First and last row of a page, as PostgREST's .range() takes them (0-based, both included). */
export function queueRows(page: number): [number, number] {
  return [(page - 1) * QUEUE_PAGE_SIZE, page * QUEUE_PAGE_SIZE - 1];
}

/** The photos on one page of a list already in memory (an animal's or a project's gallery, #phstd t5). */
export function pageSlice<T>(items: readonly T[], page: number): T[] {
  const [from, to] = queueRows(Math.min(Math.max(1, page), queuePageCount(items.length)));
  return items.slice(from, to + 1);
}

/** The page a position in the list falls on, so the full-size viewer can carry the grid with it across a page. */
export function pageOfIndex(index: number): number {
  return Math.floor(Math.max(0, index) / QUEUE_PAGE_SIZE) + 1;
}
