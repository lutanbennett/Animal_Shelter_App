import { createAdminClient } from "@/lib/supabase/admin";
import { decideCredentials, type DriveCredentialRow } from "@/lib/google/shelter-drive-decide";
import { driveRootFolderIdOf } from "@/lib/shelter-settings";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { filesUnder, planLedger } from "./recount-plan.mjs";

/**
 * The nightly storage recount (#stpie t1): reads what is really in one shelter's Drive folder and corrects the ledger
 * behind its figure (drive_file_sizes) and the date of the count (shelters.storage_counted_at). It writes nothing else
 * and nothing in Drive. ONE shelter a call, because the cron's stages share 50 subrequests. One flat listing of the
 * account, a thousand items a request, rather than a request per folder. Not a permission; it grants no access.
 * docs/decisions/2026-12-28-nightly-storage-recount.md
 */

const DUE_AFTER_MS = 20 * 60 * 60 * 1000;
const PAGE = 1000;
const CHUNK = 200;

type ShelterRow = { id: string; uses_environment_google: boolean | null; drive_root_folder_id: string | null; storage_counted_at: string | null };
type Item = { id: string; mimeType?: string; size?: string; createdTime?: string; parents?: string[] };
type LedgerRow = { drive_file_id: string; size_bytes: number; added_at: string };

export type StorageRecount =
  | { checked: null }
  | { standAside: true; left: number; need: number }
  | { checked: string; files: number; bytes: number; added: number; resized: number; removed: number };

/** The budget this needs at the least: shelters, credentials, token, a listing page, the ledger, the date, and spares. */
const NEED = 8;

/**
 * The shelters due, among those asked for (all when not said). Not said by the caller means "any night". Shelters with no
 * connection are left to fail-free skipping in `run`. `turn` rotates, so one shelter that always fails cannot keep the
 * others waiting.
 */
export function dueShelters<S extends Pick<ShelterRow, "id" | "storage_counted_at">>(shelters: S[], now: number, ids?: string[]): S[] {
  return shelters.filter((s) => (!ids || ids.includes(s.id)) && (!s.storage_counted_at || now - Date.parse(s.storage_counted_at) > DUE_AFTER_MS));
}

export async function runStorageRecount(ids?: string[], turn = Math.floor(Date.now() / (15 * 60 * 1000))): Promise<StorageRecount> {
  if (subrequestsLeft() < NEED) return { standAside: true, left: subrequestsLeft(), need: NEED };
  const due = dueShelters(await connectedShelters(), Date.now(), ids);
  if (!due.length) return { checked: null };
  return countShelter(due[turn % due.length]);
}

/**
 * Every connected shelter, counted now whether due or not (#stkjb t7: the monthly full check on the Pi, where there is no
 * subrequest limit). One shelter's failure is its own line and does not stop the others.
 */
export async function recountEveryShelter(): Promise<{ shelter: string; result?: StorageRecount; error?: string }[]> {
  const out: { shelter: string; result?: StorageRecount; error?: string }[] = [];
  for (const shelter of await connectedShelters()) {
    try {
      out.push({ shelter: shelter.id, result: await countShelter(shelter) });
    } catch (err) {
      out.push({ shelter: shelter.id, error: (err as Error)?.message ?? String(err) });
    }
  }
  return out;
}

async function connectedShelters(): Promise<ShelterRow[]> {
  const admin = createAdminClient();
  // A closed (archived) shelter is switched off: its Drive is not asked about (0428).
  const { data: shelters, error } = await admin
    .from("shelters")
    .select("id, uses_environment_google, drive_root_folder_id, storage_counted_at, shelter_drive_credentials(staged)")
    .is("archived_at", null)
    .order("id")
    .returns<(ShelterRow & { shelter_drive_credentials: { staged: boolean | null }[] | { staged: boolean | null } | null })[]>();
  if (error) throw new Error(`cannot read the shelters: ${error.message}`);
  // Never connected (no live row of its own, and not the environment's shelter): there is no folder to read.
  return (shelters ?? []).filter((s) => {
    const rows = [s.shelter_drive_credentials ?? []].flat();
    return s.uses_environment_google === true || rows.some((r) => !r.staged);
  });
}

async function countShelter(shelter: ShelterRow): Promise<StorageRecount> {
  const db = createAdminClient({ shelterId: shelter.id });
  const root = driveRootFolderIdOf(shelter);
  if (!root) throw new Error(`shelter ${shelter.id} has no Drive folder recorded`);
  const { data: row, error } = await db
    .from("shelter_drive_credentials")
    .select("shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, staged")
    .eq("shelter_id", shelter.id)
    .maybeSingle();
  if (error) throw new Error(`cannot read the credentials: ${error.message}`);
  const creds = await decideCredentials(row as DriveCredentialRow | null, shelter.uses_environment_google);

  const startedAt = Date.now();
  const files = filesUnder(await listEverything(await accessToken(creds)), root);
  if (!files) throw new Error(`shelter ${shelter.id}: its Drive folder is not in the listing; nothing changed`);

  const rows: LedgerRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error: readError } = await db
      .from("drive_file_sizes")
      .select("drive_file_id, size_bytes, added_at")
      .eq("shelter_id", shelter.id)
      .order("drive_file_id")
      .range(from, from + PAGE - 1);
    if (readError) throw new Error(`cannot read the ledger: ${readError.message}`);
    rows.push(...((data ?? []) as LedgerRow[]));
    if ((data ?? []).length < PAGE) break;
  }

  const plan = planLedger(files, rows, startedAt);
  const toRow = (f: { id: string; size: number; createdTime?: string }) => ({
    drive_file_id: f.id,
    shelter_id: shelter.id,
    size_bytes: f.size,
    ...(f.createdTime ? { added_at: f.createdTime } : {}),
  });
  for (let i = 0; i < plan.add.length; i += PAGE) {
    // ignoreDuplicates: an id another shelter already holds (two sharing a folder, on dev) stays where it is.
    const { error: e } = await db.from("drive_file_sizes").upsert(plan.add.slice(i, i + PAGE).map(toRow), { onConflict: "drive_file_id", ignoreDuplicates: true });
    if (e) throw new Error(`cannot add sizes: ${e.message}`);
  }
  for (let i = 0; i < plan.resize.length; i += PAGE) {
    const { error: e } = await db.from("drive_file_sizes").upsert(plan.resize.slice(i, i + PAGE).map(toRow), { onConflict: "drive_file_id" });
    if (e) throw new Error(`cannot correct sizes: ${e.message}`);
  }
  for (let i = 0; i < plan.remove.length; i += CHUNK) {
    const { error: e } = await db.from("drive_file_sizes").delete().eq("shelter_id", shelter.id).in("drive_file_id", plan.remove.slice(i, i + CHUNK));
    if (e) throw new Error(`cannot remove sizes: ${e.message}`);
  }
  const { error: dateError } = await db.from("shelters").update({ storage_counted_at: new Date().toISOString() }).eq("id", shelter.id);
  if (dateError) throw new Error(`cannot date the count: ${dateError.message}`);
  return {
    checked: shelter.id,
    files: files.length,
    bytes: files.reduce((n, f) => n + f.size, 0),
    added: plan.add.length,
    resized: plan.resize.length,
    removed: plan.remove.length,
  };
}

async function accessToken(creds: { clientId: string; clientSecret: string; refreshToken: string }): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!body.access_token) throw new Error(`Google token refresh failed: ${body.error ?? res.status}`);
  return body.access_token;
}

/** Every item the account can see that is not in the trash. All or nothing: a part listing would delete real rows. */
async function listEverything(token: string): Promise<Item[]> {
  const items: Item[] = [];
  let pageToken = "";
  do {
    // Keep two back for the ledger write and the date.
    if (subrequestsLeft() < 3) throw new Error("subrequest budget spent before the listing finished; nothing changed");
    const q = new URLSearchParams({ q: "trashed = false", spaces: "drive", pageSize: "1000", fields: "nextPageToken, incompleteSearch, files(id, mimeType, size, createdTime, parents)" });
    if (pageToken) q.set("pageToken", pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${q}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Drive listing failed (${res.status}); nothing changed`);
    const body = (await res.json()) as { files?: Item[]; nextPageToken?: string; incompleteSearch?: boolean };
    if (body.incompleteSearch) throw new Error("Drive said the listing was incomplete; nothing changed");
    items.push(...(body.files ?? []));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return items;
}
