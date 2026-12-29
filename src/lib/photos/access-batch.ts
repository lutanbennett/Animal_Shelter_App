import type { SupabaseClient } from "@supabase/supabase-js";
import { driveFileAccess, type DriveAccess } from "./drive-access.ts";

/**
 * One permission ask for all the pictures a page is loading, instead of one each (#phorg t7, drive_file_access_many, 0662).
 * A browser asks for each picture separately, so the grouping happens here: requests from the same login and shelter that arrive
 * together are sent as one question, and those that arrive while it is out go in the next one. NOTHING IS REMEMBERED: each answer
 * is the database's, given for a request that was already waiting, and the queue is empty again once it has answered.
 *
 * The key is the login's own access token plus the shelter header, so one caller's question is never put under another's session.
 * On a Cloudflare Worker a request may not wait on another request's I/O, so there each file is asked about on its own.
 */
const WAIT_MS = 20;
const MAX_FILES = 100; // the database refuses more than 200

type Waiting = { fileId: string; supabase: SupabaseClient; done: (access: DriveAccess) => void };
const queues = new Map<string, Waiting[]>();

async function askTogether(batch: Waiting[]) {
  const ids = [...new Set(batch.map((w) => w.fileId))];
  const answers = new Map<string, DriveAccess["access"]>();
  try {
    const { data, error } = await batch[0].supabase.rpc("drive_file_access_many", { p_drive_file_ids: ids });
    if (!error) for (const row of (data ?? []) as { file_id: string; access: DriveAccess["access"] }[]) answers.set(row.file_id, row.access);
  } catch {
    // Falls through: every file without an answer is asked about on its own.
  }
  await Promise.all(
    batch.map(async (w) => {
      const access = answers.get(w.fileId);
      // No answer (the function is not there yet, or the ask failed): the single ask, which treats its own failure as "no".
      if (access === "public" || access === "internal" || access === "none") return w.done({ access, error: false });
      w.done(await driveFileAccess(w.supabase, w.fileId).catch(() => ({ access: "none" as const, error: true })));
    }),
  );
}

async function drain(key: string) {
  const queue = queues.get(key);
  if (!queue) return;
  while (queue.length) await askTogether(queue.splice(0, MAX_FILES));
  queues.delete(key);
}

/** `key` must identify the caller exactly: whoever shares it gets their question put under one of their sessions. */
export function queueFileAccess(key: string, supabase: SupabaseClient, fileId: string, waitMs = WAIT_MS): Promise<DriveAccess> {
  return new Promise((done) => {
    let queue = queues.get(key);
    if (!queue) {
      queues.set(key, (queue = []));
      setTimeout(() => void drain(key), waitMs);
    }
    queue.push({ fileId, supabase, done });
  });
}

export async function batchedFileAccess(supabase: SupabaseClient, fileId: string, shelter: string): Promise<DriveAccess> {
  if (globalThis.navigator?.userAgent === "Cloudflare-Workers") return driveFileAccess(supabase, fileId);
  const { data } = await supabase.auth.getSession();
  return queueFileAccess(`${shelter}|${data.session?.access_token ?? "signed-out"}`, supabase, fileId);
}
