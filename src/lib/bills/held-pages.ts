/**
 * Pages of a bill kept while Google Drive is disconnected (0586), for every bill a list draws (#nodoc t52).
 * record_files_waiting() answers one bill at a time and asks the bill's own read check, so a login that may not read a bill
 * is told 0. Nothing is asked at all while the shelter's storage is usable: held files only exist while it is not, and are
 * filed when it returns. A payment slip is refused while holding (the bill route says so), so a held count is only ever pages.
 * Every bill is asked, with no cap: the list itself is bounded (SHOWN), so a bill past any number still shows its line.
 */
export type AskWaiting = (billId: string) => Promise<number | null | undefined>;

export async function heldPagesByBill(ids: string[], storageUsable: boolean, ask: AskWaiting, batch = 25): Promise<Map<string, number>> {
  const held = new Map<string, number>();
  if (storageUsable) return held;
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += batch) {
    await Promise.all(unique.slice(i, i + batch).map(async (id) => {
      const n = await ask(id).catch(() => null);
      if (typeof n === "number" && n > 0) held.set(id, n);
    }));
  }
  return held;
}
