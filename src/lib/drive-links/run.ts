import { createAdminClient } from "@/lib/supabase/admin";
import { decideCredentials, type DriveCredentialRow, type DriveCredentials } from "@/lib/google/shelter-drive-decide";
import { redactSecrets } from "@/lib/status/run";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { BATCH_SIZE, askAll, batchBody, chunks, parseBatch } from "../../../scripts/lib/drive-id-check.mjs";

/**
 * The nightly dead Drive link check (#dlnkc t2): ONE shelter a call, a few hundred ids at a time, because every cron stage
 * shares 50 subrequests (worker/subrequests.mjs). A pass under way is carried on first (drive_link_progress, 0666); else
 * the shelter checked longest ago (or never) and more than 20 hours back starts one. The ids are asked with that
 * shelter's own account and only a finished pass replaces the last result. Ids that could not be asked are counted as
 * unasked, never as dead. Not a permission; it grants no access. docs/decisions/2026-12-30-drive-link-check-in-parts.md
 */

const DUE_AFTER_MS = 20 * 60 * 60 * 1000;
/** The most Drive batches (of a hundred ids) one call asks, however much budget is left. */
const MAX_BATCHES = 10;
/** Kept back from the batches: the slice, the credentials, the token, the save, and one for a retry. */
const OVERHEAD = 5;

type StoredId = { table_name: string; column_name: string; row_id: string | null; drive_id: string };
type Verdict = { group: "resolves" | "gone" | "unasked"; why?: string };
type CheckRow = { checked_at: string } | null;
type Dead = { table: string; column: string; row_id: string | null; drive_id: string; answer: string | undefined };
type Progress = { started_at: string; after_id: string; ids_asked: number; ids_unasked: number; dead: Dead[] };
type ShelterRow = {
  id: string;
  uses_environment_google: boolean | null;
  drive_link_checks: CheckRow | CheckRow[];
  drive_link_progress?: Progress | Progress[] | null;
};
type Slice = { remaining: number; rows: StoredId[] };
type Answer = { verdicts: Map<string, Verdict>; refused: boolean };

export type DriveLinkRun =
  | { checked: null }
  | { standAside: true; left: number; need: number }
  | { partial: string; asked: number; unasked: number; dead: number; remaining: number }
  | { checked: string; asked: number; unasked: number; dead: number };

const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

/** The shelter whose turn it is, or null when none is due. A pass under way comes first (oldest first), then never checked. */
export function dueShelter(shelters: ShelterRow[], now: number): ShelterRow | null {
  const started = (s: ShelterRow) => one(s.drive_link_progress)?.started_at;
  const under = shelters.filter((s) => started(s)).sort((a, b) => Date.parse(started(a)!) - Date.parse(started(b)!));
  if (under[0]) return under[0];
  const last = (s: ShelterRow) => {
    const c = one(s.drive_link_checks);
    return c ? Date.parse(c.checked_at) : 0;
  };
  const due = shelters.filter((s) => now - last(s) > DUE_AFTER_MS).sort((a, b) => last(a) - last(b));
  return due[0] ?? null;
}

/** How many batches this call may ask with `left` subrequests, or 0 when even one will not fit. */
export function batchesFor(left: number): number {
  if (left < OVERHEAD) return 0;
  return Math.min(MAX_BATCHES, Math.max(1, left - OVERHEAD));
}

/** What one call adds to a pass: the ids reached, what is left, and the running totals and dead rows. */
export function advance(before: Progress | null, slice: Slice, ids: string[], { verdicts, refused }: Answer) {
  const reached = ids.filter((id) => verdicts.has(id));
  // No usable account or a refused token answers for everything still to be asked, so the pass ends here.
  const remaining = refused ? 0 : slice.remaining - reached.length;
  const missed = refused ? slice.remaining : reached.filter((id) => verdicts.get(id)?.group === "unasked").length;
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
    asked: (before?.ids_asked ?? 0) + (refused ? 0 : reached.length - missed),
    unasked: (before?.ids_unasked ?? 0) + missed,
    dead,
  };
}

export async function runDriveLinkCheck(): Promise<DriveLinkRun> {
  // A closed (archived) shelter is switched off: its Drive is not asked about (0428).
  const { data: shelters, error } = await createAdminClient()
    .from("shelters")
    .select("id, uses_environment_google, drive_link_checks(checked_at), drive_link_progress(started_at, after_id, ids_asked, ids_unasked, dead)")
    .is("archived_at", null)
    .returns<ShelterRow[]>();
  if (error) throw new Error(`cannot read the shelters: ${error.message}`);
  const shelter = dueShelter(shelters ?? [], Date.now());
  if (!shelter) return { checked: null };
  const db = createAdminClient({ shelterId: shelter.id });

  const batches = batchesFor(subrequestsLeft());
  if (!batches) return { standAside: true, left: subrequestsLeft(), need: OVERHEAD };

  const before = one(shelter.drive_link_progress);
  const { data, error: idError } = await db.rpc("drive_ids_slice", { p_shelter: shelter.id, p_after: before?.after_id ?? "", p_limit: batches * BATCH_SIZE });
  if (idError) throw new Error(`cannot read the stored ids: ${idError.message}`);
  const slice = data as Slice;
  // In the database's order, which is the order the next slice starts from.
  const ids = [...new Set(slice.rows.map((r) => r.drive_id))];

  const answer: Answer = ids.length ? await askDrive(db, shelter, ids) : { verdicts: new Map(), refused: false };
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
  return { checked: shelter.id, asked, unasked, dead: dead.length };
}

/**
 * The verdicts of the ids reached, which is always the first so many: asking stops when the budget would not leave the
 * save. `refused` when there is no usable account or the token is refused, which is every id's answer.
 */
async function askDrive(db: ReturnType<typeof createAdminClient>, shelter: ShelterRow, ids: string[]): Promise<Answer> {
  const refuse = (why: string): Answer => {
    console.error(`drive-links: shelter ${shelter.id}: could not ask: ${redactSecrets(why)}`);
    return { verdicts: new Map(), refused: true };
  };
  let token: string;
  try {
    const { data: row, error } = await db
      .from("shelter_drive_credentials")
      .select("shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, staged")
      .eq("shelter_id", shelter.id)
      .maybeSingle();
    if (error) return refuse(error.message);
    const creds: DriveCredentials = await decideCredentials(row as DriveCredentialRow | null, shelter.uses_environment_google);
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
    });
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
    if (!body.access_token) return refuse(`token refresh failed: ${body.error ?? res.status}`);
    token = body.access_token;
  } catch (err) {
    return refuse(err instanceof Error ? err.message : String(err));
  }
  const send = async (batch: string[]) => {
    // Every retry is another request from the same budget; keep one back for the save.
    if (subrequestsLeft() < 2) throw new Error("subrequest budget spent");
    const boundary = "drive-link-check";
    const r = await fetch("https://www.googleapis.com/batch/drive/v3", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/mixed; boundary=${boundary}` },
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
  return { verdicts, refused: false };
}
