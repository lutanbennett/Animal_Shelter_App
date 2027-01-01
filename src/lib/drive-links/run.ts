import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { decideCredentials, type DriveCredentialRow, type DriveCredentials } from "@/lib/google/shelter-drive-decide";
import { redactSecrets } from "@/lib/status/run";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { BATCH_SIZE, askAll, batchBody, chunks, parseBatch } from "../../../scripts/lib/drive-id-check.mjs";

/**
 * The nightly dead Drive link job (#dlnkc t2, #stkjb t6): ONE shelter a call, because every cron stage shares 50
 * subrequests (worker/subrequests.mjs). Nightly it reads only what changed in that shelter's Drive since last time
 * (changes.list from the saved token, drive_change_tokens 0683): a file deleted or in the bin comes off the size ledger
 * and every record holding it is listed as dead. The first time (and after the shelter's Google connection changes) it
 * takes a token and then asks about every stored id once, a few hundred at a time (drive_link_progress, 0666), so a link
 * already dead before the token is found. Ids that could not be asked are counted as unasked, never as dead.
 * Not a permission; it grants no access. docs/decisions/2027-01-01-drive-change-list-replaces-nightly-link-check.md
 */

const DUE_AFTER_MS = 20 * 60 * 60 * 1000;
/** The most Drive batches (of a hundred ids) one call asks, however much budget is left. */
const MAX_BATCHES = 10;
/** Kept back from the batches: the slice, the credentials, the token, the save, and one for a retry. */
const OVERHEAD = 5;
/** The most pages (of a thousand changes) one call reads. */
const MAX_PAGES = 10;

type StoredId = { table_name: string; column_name: string; row_id: string | null; drive_id: string };
type Verdict = { group: "resolves" | "gone" | "unasked"; why?: string };
type CheckRow = { checked_at: string } | null;
type Dead = { table: string; column: string; row_id: string | null; drive_id: string; answer: string | undefined };
type Progress = { started_at: string; after_id: string; ids_asked: number; ids_unasked: number; dead: Dead[] };
type TokenRow = { page_token: string; credential: string; baseline_done: boolean; caught_up_at: string };
type Change = { fileId?: string; removed?: boolean; file?: { trashed?: boolean } };
type ShelterRow = {
  id: string;
  uses_environment_google: boolean | null;
  drive_link_checks: CheckRow | CheckRow[];
  drive_link_progress?: Progress | Progress[] | null;
  drive_change_tokens?: TokenRow | TokenRow[] | null;
};
type Slice = { remaining: number; rows: StoredId[] };
type Answer = { verdicts: Map<string, Verdict> };
type Account = { headers: { Authorization: string }; fingerprint: string };
type Db = ReturnType<typeof createAdminClient>;

export type DriveLinkRun =
  | { checked: null }
  | { standAside: true; left: number; need: number }
  | { partial: string; asked: number; unasked: number; dead: number; remaining: number }
  | { checked: string; asked: number; unasked: number; dead: number }
  | { changes: string; seen: number; dead: number; removed: number; more: boolean }
  | { refused: string }
  | { restarted: string };

const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

/**
 * The shelter whose turn it is, or null when none is due. A first pass under way comes first (oldest first), then a
 * shelter with no token yet, then the one whose change list was read longest ago and more than 20 hours back.
 */
export function dueShelter(shelters: ShelterRow[], now: number): ShelterRow | null {
  const started = (s: ShelterRow) => one(s.drive_link_progress)?.started_at;
  const under = shelters.filter((s) => started(s)).sort((a, b) => Date.parse(started(a)!) - Date.parse(started(b)!));
  if (under[0]) return under[0];
  const last = (s: ShelterRow) => {
    const t = one(s.drive_change_tokens);
    // No token, or one whose first pass has not run: due at once. An empty token is a refused account: once a day.
    return !t || (t.page_token && !t.baseline_done) ? 0 : Date.parse(t.caught_up_at);
  };
  const due = shelters.filter((s) => now - last(s) > DUE_AFTER_MS).sort((a, b) => last(a) - last(b));
  return due[0] ?? null;
}

/** What a run of changes means: files now gone (deleted, or in the bin) and files that are not. The last word wins. */
export function foldChanges(changes: Change[]) {
  const now = new Map<string, "404" | "trashed" | null>();
  for (const c of changes) {
    if (!c.fileId) continue;
    now.set(c.fileId, c.removed ? "404" : c.file?.trashed ? "trashed" : null);
  }
  const gone: { drive_id: string; answer: "404" | "trashed" }[] = [];
  const back: string[] = [];
  for (const [drive_id, answer] of now) {
    if (answer) gone.push({ drive_id, answer });
    else back.push(drive_id);
  }
  return { gone, back };
}

/** How many batches this call may ask with `left` subrequests, or 0 when even one will not fit. */
export function batchesFor(left: number): number {
  if (left < OVERHEAD) return 0;
  return Math.min(MAX_BATCHES, Math.max(1, left - OVERHEAD));
}

/** What one call adds to a pass: the ids reached, what is left, and the running totals and dead rows. */
export function advance(before: Progress | null, slice: Slice, ids: string[], { verdicts }: Answer) {
  const reached = ids.filter((id) => verdicts.has(id));
  const remaining = slice.remaining - reached.length;
  const missed = reached.filter((id) => verdicts.get(id)?.group === "unasked").length;
  const dead: Dead[] = [
    ...(before?.dead ?? []),
    ...slice.rows.flatMap((r) => {
      const v = verdicts.get(r.drive_id);
      return v?.group === "gone" ? [{ table: r.table_name, column: r.column_name, row_id: r.row_id, drive_id: r.drive_id, answer: v.why }] : [];
    }),
  ];
  return {
    reached,
    remaining,
    asked: (before?.ids_asked ?? 0) + reached.length - missed,
    unasked: (before?.ids_unasked ?? 0) + missed,
    dead,
  };
}

export async function runDriveLinkCheck(): Promise<DriveLinkRun> {
  // A closed (archived) shelter is switched off: its Drive is not asked about (0428).
  const { data: shelters, error } = await createAdminClient()
    .from("shelters")
    .select(
      "id, uses_environment_google, drive_link_checks(checked_at), drive_link_progress(started_at, after_id, ids_asked, ids_unasked, dead), drive_change_tokens(page_token, credential, baseline_done, caught_up_at)",
    )
    .is("archived_at", null)
    .returns<ShelterRow[]>();
  if (error) throw new Error(`cannot read the shelters: ${error.message}`);
  const shelter = dueShelter(shelters ?? [], Date.now());
  if (!shelter) return { checked: null };
  const db = createAdminClient({ shelterId: shelter.id });

  if (!batchesFor(subrequestsLeft())) return { standAside: true, left: subrequestsLeft(), need: OVERHEAD };

  let account: Account;
  try {
    account = await connect(db, shelter);
  } catch (err) {
    return refuse(db, shelter, err instanceof Error ? err.message : String(err));
  }

  let row = one(shelter.drive_change_tokens);
  let before = one(shelter.drive_link_progress);
  if (!row?.page_token || row.credential !== account.fingerprint) {
    // Take the token BEFORE the first pass, so nothing deleted during the pass is missed; start any half pass again.
    const res = await fetch("https://www.googleapis.com/drive/v3/changes/startPageToken", { headers: account.headers });
    const body = (await res.json().catch(() => ({}))) as { startPageToken?: string };
    if (!body.startPageToken) return refuse(db, shelter, `no start token: ${res.status}`);
    row = { page_token: body.startPageToken, credential: account.fingerprint, baseline_done: false, caught_up_at: new Date().toISOString() };
    const { error: tokenError } = await db.from("drive_change_tokens").upsert({ shelter_id: shelter.id, ...row });
    if (tokenError) throw new Error(`cannot save the token: ${tokenError.message}`);
    if (before) {
      const { error: dropError } = await db.from("drive_link_progress").delete().eq("shelter_id", shelter.id);
      if (dropError) throw new Error(`cannot start the pass again: ${dropError.message}`);
      before = null;
    }
  }
  return row.baseline_done ? readChanges(db, shelter, account, row.page_token) : fullPass(db, shelter, account, before);
}

/** Every stored id, asked a slice at a time; run once, before the change list takes over. */
async function fullPass(db: Db, shelter: ShelterRow, account: Account, before: Progress | null): Promise<DriveLinkRun> {
  const batches = batchesFor(subrequestsLeft());
  if (!batches) return { standAside: true, left: subrequestsLeft(), need: OVERHEAD };
  const { data, error: idError } = await db.rpc("drive_ids_slice", { p_shelter: shelter.id, p_after: before?.after_id ?? "", p_limit: batches * BATCH_SIZE });
  if (idError) throw new Error(`cannot read the stored ids: ${idError.message}`);
  const slice = data as Slice;
  // In the database's order, which is the order the next slice starts from.
  const ids = [...new Set(slice.rows.map((r) => r.drive_id))];

  const answer: Answer = ids.length ? await askDrive(account, ids) : { verdicts: new Map() };
  const { reached, remaining, asked, unasked, dead } = advance(before, slice, ids, answer);

  if (remaining > 0) {
    // Nothing asked: leave the place where it was, rather than step past ids nobody was asked about.
    if (!reached.length) return { standAside: true, left: subrequestsLeft(), need: OVERHEAD };
    const { error: saveError } = await db.from("drive_link_progress").upsert({
      shelter_id: shelter.id,
      started_at: before?.started_at ?? new Date().toISOString(),
      after_id: reached[reached.length - 1],
      ids_asked: asked,
      ids_unasked: unasked,
      dead,
    });
    if (saveError) throw new Error(`cannot save the place: ${saveError.message}`);
    return { partial: shelter.id, asked, unasked, dead: dead.length, remaining };
  }
  // Also removes the progress row (0666).
  const { error: saveError } = await db.rpc("record_drive_link_check", { p_shelter: shelter.id, p_asked: asked, p_unasked: unasked, p_dead: dead });
  if (saveError) throw new Error(`cannot record the check: ${saveError.message}`);
  const { error: doneError } = await db.from("drive_change_tokens").update({ baseline_done: true, caught_up_at: new Date().toISOString() }).eq("shelter_id", shelter.id);
  if (doneError) throw new Error(`cannot finish the first pass: ${doneError.message}`);
  return { checked: shelter.id, asked, unasked, dead: dead.length };
}

/** The changes since the saved token, as many pages as the budget allows; the rest wait at the saved place. */
async function readChanges(db: Db, shelter: ShelterRow, account: Account, token: string): Promise<DriveLinkRun> {
  const changes: Change[] = [];
  let pageToken = token;
  let done = false;
  // Keep one back for the save.
  for (let page = 0; !done && page < MAX_PAGES && subrequestsLeft() >= 2; page++) {
    const q = new URLSearchParams({
      pageToken,
      pageSize: "1000",
      includeRemoved: "true",
      spaces: "drive",
      fields: "nextPageToken, newStartPageToken, changes(fileId, removed, file(trashed))",
    });
    const res = await fetch(`https://www.googleapis.com/drive/v3/changes?${q}`, { headers: account.headers });
    if (!res.ok) {
      // A token Drive no longer knows: forget it, so the next run takes a new one and asks about every id again.
      if ([400, 404, 410].includes(res.status)) {
        const { error } = await db.from("drive_change_tokens").delete().eq("shelter_id", shelter.id);
        if (error) throw new Error(`cannot forget the token: ${error.message}`);
        console.error(`drive-links: shelter ${shelter.id}: change token refused (${res.status}); starting again`);
        return { restarted: shelter.id };
      }
      throw new Error(`cannot read the changes (${res.status})`);
    }
    const body = (await res.json()) as { changes?: Change[]; nextPageToken?: string; newStartPageToken?: string };
    changes.push(...(body.changes ?? []));
    done = !body.nextPageToken;
    const next = body.nextPageToken ?? body.newStartPageToken;
    if (!next) throw new Error("Drive gave no place to carry on from");
    pageToken = next;
  }
  if (pageToken === token && !done) return { standAside: true, left: subrequestsLeft(), need: 2 };
  const { gone, back } = foldChanges(changes);
  const { data, error } = await db.rpc("record_drive_changes", { p_shelter: shelter.id, p_gone: gone, p_back: back, p_token: pageToken, p_done: done });
  if (error) throw new Error(`cannot record the changes: ${error.message}`);
  const result = data as { dead: number; removed: number };
  return { changes: shelter.id, seen: changes.length, dead: result.dead, removed: result.removed, more: !done };
}

/** This shelter's own Google account: a bearer header, and a fingerprint of the connection it came from. */
async function connect(db: Db, shelter: ShelterRow): Promise<Account> {
  const { data: row, error } = await db
    .from("shelter_drive_credentials")
    .select("shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, staged")
    .eq("shelter_id", shelter.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const creds: DriveCredentials = await decideCredentials(row as DriveCredentialRow | null, shelter.uses_environment_google);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!body.access_token) throw new Error(`token refresh failed: ${body.error ?? res.status}`);
  const fingerprint = createHash("sha256").update(creds.refreshToken).digest("hex").slice(0, 16);
  return { headers: { Authorization: `Bearer ${body.access_token}` }, fingerprint };
}

/** No usable account: a shelter never checked shows every id as unasked, and it is tried again tomorrow. */
async function refuse(db: Db, shelter: ShelterRow, why: string): Promise<DriveLinkRun> {
  console.error(`drive-links: shelter ${shelter.id}: could not ask: ${redactSecrets(why)}`);
  if (!one(shelter.drive_link_checks)) {
    const { data, error } = await db.rpc("drive_ids_slice", { p_shelter: shelter.id, p_after: "", p_limit: 0 });
    if (error) throw new Error(`cannot count the stored ids: ${error.message}`);
    const { error: saveError } = await db.rpc("record_drive_link_check", { p_shelter: shelter.id, p_asked: 0, p_unasked: (data as Slice).remaining, p_dead: [] });
    if (saveError) throw new Error(`cannot record the check: ${saveError.message}`);
  }
  const held = one(shelter.drive_change_tokens);
  const { error } = await db.from("drive_change_tokens").upsert({
    shelter_id: shelter.id,
    page_token: held?.page_token ?? "",
    credential: held?.credential ?? "",
    baseline_done: held?.baseline_done ?? false,
    caught_up_at: new Date().toISOString(),
  });
  if (error) throw new Error(`cannot note the refusal: ${error.message}`);
  return { refused: shelter.id };
}

/**
 * The verdicts of the ids reached, which is always the first so many: asking stops when the budget would not leave the
 * save.
 */
async function askDrive(account: Account, ids: string[]): Promise<Answer> {
  const send = async (batch: string[]) => {
    // Every retry is another request from the same budget; keep one back for the save.
    if (subrequestsLeft() < 2) throw new Error("subrequest budget spent");
    const boundary = "drive-link-check";
    const r = await fetch("https://www.googleapis.com/batch/drive/v3", {
      method: "POST",
      headers: { ...account.headers, "Content-Type": `multipart/mixed; boundary=${boundary}` },
      body: batchBody(batch, boundary),
    });
    const text = await r.text();
    // A refusal of the whole batch is every id's answer, and never a 404.
    if (!r.ok) return new Map(batch.map((id) => [id, { status: r.status === 404 ? 502 : r.status }]));
    return parseBatch(text, r.headers.get("content-type"), batch);
  };
  const verdicts = new Map<string, Verdict>();
  for (const batch of chunks(ids)) {
    if (subrequestsLeft() < 2) break;
    for (const [id, v] of (await askAll(batch, send, { attempts: 2 })) as Map<string, Verdict>) verdicts.set(id, v);
  }
  return { verdicts };
}
