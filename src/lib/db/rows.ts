/**
 * The safe form of reading a list (CR-30). A failed read used to be `data ?? []`, which draws the empty
 * state ("nothing waiting") when the database did not answer. This throws instead, so the error boundary shows.
 */
export function rows<T>(result: { data: T[] | null; error: { message: string } | null }): T[] {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}
