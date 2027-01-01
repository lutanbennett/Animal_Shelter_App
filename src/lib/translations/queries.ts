import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ROW_COLUMNS,
  type TranslationQueueRow,
  type TranslationRow,
  type TranslationStatus,
} from "./types";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** Translation rows for some records of one table, keyed by translationKey(). */
export type TranslationMap = Map<string, TranslationRow>;

export function translationKey(rowId: string, column: string) {
  return `${rowId}:${column}`;
}

/**
 * Translation rows, in ONE language, for some records of one table, keyed by translationKey().
 * `lang` has no default on purpose (0490 made a field carry one row per target language): a caller
 * with no language in hand is a caller to fix, not a reason to pick one.
 */
export async function loadTranslations(
  supabase: SupabaseClient,
  table: string,
  rowIds: string[],
  lang: string,
): Promise<TranslationMap> {
  const map: TranslationMap = new Map();
  if (rowIds.length === 0) return map;
  const { data } = await supabase
    .from("translations")
    .select(ROW_COLUMNS)
    .eq("table_name", table)
    .eq("target_lang", lang)
    .in("row_id", rowIds)
    .returns<TranslationRow[]>();
  for (const row of data ?? []) {
    map.set(translationKey(row.row_id, row.column_name), row);
  }
  return map;
}

/** Ids go in the URL, so a long list is read in chunks. */
export const ID_CHUNK = 150;

export function chunked<T>(items: T[], size = ID_CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** A queue row cut down to what the counts and the per-section pick need. */
export type TranslationQueueKey = Pick<TranslationQueueRow, "id" | "table_name" | "status">;

/** Every queue row's id, table and status, in the queue's order, without its text. */
export async function loadTranslationQueueKeys(supabase: SupabaseClient): Promise<{ rows: TranslationQueueKey[]; error: string | null }> {
  const { data, error } = await supabase
    .from("translation_queue")
    .select("id, table_name, status")
    .order("updated_at", { ascending: true })
    .order("id", { ascending: true })
    .returns<TranslationQueueKey[]>();
  const order: Record<TranslationStatus, number> = { stale: 0, draft: 1, pending: 2, approved: 3 };
  const rows = (data ?? []).sort((a, b) => order[a.status] - order[b.status]);
  return { rows, error: await dbErrorTextOrNull("translations.queries", error) };
}

/** The full queue rows for some ids, in the order asked. */
export async function loadTranslationQueueRows(supabase: SupabaseClient, ids: string[]): Promise<{ rows: TranslationQueueRow[]; error: string | null }> {
  const results = await Promise.all(
    chunked(ids).map((chunk) =>
      supabase.from("translation_queue").select(`${ROW_COLUMNS}, tier, record_label, record_path`).in("id", chunk).returns<TranslationQueueRow[]>(),
    ),
  );
  const byId = new Map(results.flatMap((r) => r.data ?? []).map((r) => [r.id, r]));
  const error = results.find((r) => r.error)?.error ?? null;
  return { rows: ids.flatMap((id) => byId.get(id) ?? []), error: await dbErrorTextOrNull("translations.queries", error) };
}

/** The statuses a manager still has something to do about. */
export const OPEN_STATUSES: TranslationStatus[] = ["pending", "stale", "draft"];

/**
 * The manager's queue. Stale first — a wrong translation that is live
 * matters more than a missing one — then drafts, then pending; oldest
 * first within each so nothing sits at the bottom forever.
 */
export async function loadTranslationQueue(
  supabase: SupabaseClient,
  options: { includeApproved?: boolean } = {},
): Promise<{ rows: TranslationQueueRow[]; error: string | null }> {
  let query = supabase
    .from("translation_queue")
    .select(`${ROW_COLUMNS}, tier, record_label, record_path`)
    .order("updated_at", { ascending: true });
  if (!options.includeApproved) query = query.in("status", OPEN_STATUSES);
  const { data, error } = await query.returns<TranslationQueueRow[]>();
  const order: Record<TranslationStatus, number> = { stale: 0, draft: 1, pending: 2, approved: 3 };
  const rows = (data ?? []).sort((a, b) => order[a.status] - order[b.status]);
  return { rows, error: await dbErrorTextOrNull("translations.queries", error) };
}

export async function countOpenTranslations(supabase: SupabaseClient): Promise<number> {
  const { count } = await supabase
    .from("translations")
    .select("id", { count: "exact", head: true })
    .in("status", OPEN_STATUSES);
  return count ?? 0;
}

/**
 * Names for login ids, through login_display_name() (0370): the display name, never an address. A translations-only
 * login cannot read app_users, so this is the route for any screen with that gap. An id with no name is left out.
 */
export async function loadLoginNames(supabase: SupabaseClient, ids: (string | null)[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const out: Record<string, string> = {};
  await Promise.all(
    unique.map(async (id) => {
      const { data } = await supabase.rpc("login_display_name", { p_user: id });
      if (typeof data === "string" && data) out[id] = data;
    }),
  );
  return out;
}
