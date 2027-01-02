import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Check once, then draw the page (Lutan, 2027-01-02). A page that has just read a list of photo rows under this login's own cards has
 * already had the database's answer for every picture in it: the row that holds a file is exactly what can_see_drive_files() looks for.
 * It notes that answer here, and the picture requests that follow use it instead of asking the database again.
 *
 * What is noted is "this signed-in session, at this shelter, was shown this file", for KEEP_MS. The key is the session's own access
 * token (hashed, so no token is held here) and the shelter, so a copied picture link opens for nobody else, and a signed-out caller
 * is never noted. Nothing leaves the server and no address changes. NOT NOTED NEVER MEANS "NO": it means the database is asked, as
 * before, so a restart, an expired note, a renewed sign-in or the Cloudflare fallback only costs the old question.
 *
 * Only call rememberPageFiles() with files from rows read by the SIGNED-IN client, never the service role. A file that is public needs no
 * note: noting it would serve it uncached, as a private one.
 */
const KEEP_MS = 5 * 60 * 1000;
const MAX_SESSIONS = 500;
const MAX_FILES = 500; // for one session; the oldest go first

type Notes = Map<string, Map<string, number>>;
// On globalThis because Next bundles pages and routes apart, and each bundle would otherwise have a list of its own.
const store = globalThis as { __pageFiles?: Notes };
const notes: Notes = (store.__pageFiles ??= new Map());

/** Null for a caller with no session: nobody signed out is ever noted. */
export function sessionKey(token: string | null | undefined, shelter: string): string | null {
  return token ? createHash("sha256").update(`${shelter}|${token}`).digest("hex") : null;
}

export function note(key: string, fileIds: string[], now = Date.now()): void {
  const files = notes.get(key) ?? new Map<string, number>();
  // Taken out and put back, so the session used longest ago is the first in the map and the first dropped.
  notes.delete(key);
  notes.set(key, files);
  for (const id of fileIds) {
    files.delete(id);
    files.set(id, now + KEEP_MS);
  }
  for (const id of files.keys()) {
    if (files.size <= MAX_FILES) break;
    files.delete(id);
  }
  for (const k of notes.keys()) {
    if (notes.size <= MAX_SESSIONS) break;
    notes.delete(k);
  }
}

export function noted(key: string, fileId: string, now = Date.now()): boolean {
  const until = notes.get(key)?.get(fileId);
  return until !== undefined && now < until;
}

async function keyFor(supabase: SupabaseClient, shelter: string) {
  const { data } = await supabase.auth.getSession();
  return sessionKey(data.session?.access_token, shelter);
}

export async function rememberPageFiles(supabase: SupabaseClient, shelter: string, fileIds: string[]): Promise<void> {
  if (fileIds.length === 0) return;
  const key = await keyFor(supabase, shelter);
  if (key) note(key, fileIds);
}

/** True only when this same session was shown this file by a page in the last few minutes. */
export async function wasShownOnPage(supabase: SupabaseClient, shelter: string, fileId: string): Promise<boolean> {
  const key = await keyFor(supabase, shelter);
  return key !== null && noted(key, fileId);
}
