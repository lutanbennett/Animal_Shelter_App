import type { createClient } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * A supplier name refused by suppliers_name_per_shelter_idx (0521, #supdp), in words that name the row holding it.
 * Detected by Postgres code 23505 plus the index name, never by message wording. An ARCHIVED holder gets its own
 * sentence: the user cannot see that row in any list, so "taken" alone would read as a bug.
 * Returns null when the error is not this index, so the caller falls through to its usual handling.
 */
const INDEX = "suppliers_name_per_shelter_idx";

type DbError = { code?: string; message?: string; details?: string | null };

export function isDuplicateSupplierName(error: DbError): boolean {
  return error.code === "23505" && `${error.message ?? ""} ${error.details ?? ""}`.includes(INDEX);
}

const fold = (s: string) => s.trim().toLowerCase();

export async function duplicateSupplierNameMessage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  t: Dictionary,
  name: string,
  error: DbError,
  exceptId?: string,
): Promise<string | null> {
  if (!isDuplicateSupplierName(error)) return null;
  const escaped = name.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await supabase
    .from("suppliers")
    .select("id, name, archived_at")
    .ilike("name", `%${escaped}%`)
    .limit(20)
    .returns<{ id: string; name: string; archived_at: string | null }[]>();
  const holder = (data ?? []).find((r) => r.id !== exceptId && fold(r.name) === fold(name));
  const words = t.management.suppliers.errors;
  if (!holder) return words.nameTaken;
  return holder.archived_at ? words.nameTakenArchived(holder.name) : words.nameTakenBy(holder.name);
}
