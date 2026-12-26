/**
 * Every row of a read, a page at a time. The API hands back at most 1,000 rows per request whatever .limit() says, so a
 * single read of document_uploads silently stops at 1,000 and a file whose row is past that looks like an orphan (CR-20).
 * The caller orders the read (by a unique column) so pages do not overlap. A failed page throws: never a short list.
 */
export const PAGE_SIZE = 1000;

export async function readAllPaged<T>(
  read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) return out;
  }
}
