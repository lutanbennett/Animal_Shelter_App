"use server";

// write-requests: read-only -- loadShelterCounts only reads counts through a stable function and writes nothing.

import { isProductAdmin } from "@/lib/auth/product-admin";
import { readAllCounts } from "@/lib/health/waiting-reads";

/** #dhlth t3: the per-queue counts behind one card, read only when the card is opened (the live count for every shelter takes seconds).
 *  Product administrators only: anything else gets null, and the function itself answers nothing to anyone else too. Counts, never rows. */
export async function loadShelterCounts(shelterId: string): Promise<Record<string, number> | null> {
  if (!(await isProductAdmin())) return null;
  const all = await readAllCounts();
  if (!all) return null;
  return all.find((c) => c.shelterId === shelterId)?.byQueue ?? {};
}
