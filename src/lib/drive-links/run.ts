import { createAdminClient } from "@/lib/supabase/admin";
import { decideCredentials, type DriveCredentialRow, type DriveCredentials } from "@/lib/google/shelter-drive-decide";
import { redactSecrets } from "@/lib/status/run";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { askAll, batchBody, chunks, parseBatch } from "../../../scripts/lib/drive-id-check.mjs";

/**
 * The nightly dead Drive link check (#dlnkc t2): ONE shelter a call, the one checked longest ago (or never) and more
 * than 20 hours back, because every cron stage shares 50 subrequests (worker/subrequests.mjs). Its ids are asked with
 * that shelter's own account and the result replaces the last one. Ids that could not be asked are counted as unasked,
 * never as dead. Not a permission; it grants no access. docs/decisions/2026-12-17-dead-drive-links.md
 */

const DUE_AFTER_MS = 20 * 60 * 60 * 1000;
/** PostgREST returns at most this many rows a request. */
const PAGE = 1000;

type StoredId = { table_name: string; column_name: string; row_id: string | null; drive_id: string };
type Verdict = { group: "resolves" | "gone" | "unasked"; why?: string };
type CheckRow = { checked_at: string } | null;
type ShelterRow = { id: string; uses_environment_google: boolean | null; drive_link_checks: CheckRow | CheckRow[] };

export type DriveLinkRun =
  | { checked: null }
  | { standAside: true; left: number; need: number }
  | { checked: string; asked: number; unasked: number; dead: number };

/** The shelter whose turn it is, or null when none is due. Never checked comes first. */
export function dueShelter(shelters: ShelterRow[], now: number): ShelterRow | null {
  const last = (s: ShelterRow) => {
    const c = Array.isArray(s.drive_link_checks) ? s.drive_link_checks[0] : s.drive_link_checks;
    return c ? Date.parse(c.checked_at) : 0;
  };
  const due = shelters.filter((s) => now - last(s) > DUE_AFTER_MS).sort((a, b) => last(a) - last(b));
  return due[0] ?? null;
}

export async function runDriveLinkCheck(): Promise<DriveLinkRun> {
  // A closed (archived) shelter is switched off: its Drive is not asked about (0428).
  const { data: shelters, error } = await createAdminClient()
    .from("shelters")
    .select("id, uses_environment_google, drive_link_checks(checked_at)")
    .is("archived_at", null)
    .returns<ShelterRow[]>();
  if (error) throw new Error(`cannot read the shelters: ${error.message}`);
  const shelter = dueShelter(shelters ?? [], Date.now());
  if (!shelter) return { checked: null };
  const db = createAdminClient({ shelterId: shelter.id });

  const rows: StoredId[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error: idError } = await db
      .rpc("drive_ids_stored", { p_shelter: shelter.id })
      .order("table_name")
      .order("drive_id")
      .order("row_id")
      .range(from, from + PAGE - 1);
    if (idError) throw new Error(`cannot read the stored ids: ${idError.message}`);
    rows.push(...((data ?? []) as StoredId[]));
    if ((data ?? []).length < PAGE) break;
  }
  const ids = [...new Set(rows.map((r) => r.drive_id))];

  // The token, one request per hundred ids, and the write of the result.
  const need = chunks(ids).length + 2;
  if (ids.length && subrequestsLeft() < need) return { standAside: true, left: subrequestsLeft(), need };

  const verdicts = ids.length ? await askDrive(db, shelter, ids) : new Map<string, Verdict>();
  const unasked = ids.filter((id) => verdicts.get(id)?.group === "unasked").length;
  const dead = rows.flatMap((r) => {
    const v = verdicts.get(r.drive_id);
    return v?.group === "gone" ? [{ table: r.table_name, column: r.column_name, row_id: r.row_id, drive_id: r.drive_id, answer: v.why }] : [];
  });
  const { error: saveError } = await db.rpc("record_drive_link_check", { p_shelter: shelter.id, p_asked: ids.length - unasked, p_unasked: unasked, p_dead: dead });
  if (saveError) throw new Error(`cannot record the check: ${saveError.message}`);
  return { checked: shelter.id, asked: ids.length - unasked, unasked, dead: dead.length };
}

/** Every id's verdict. No usable account, or a refused token, is "unasked" for all of them. */
async function askDrive(db: ReturnType<typeof createAdminClient>, shelter: ShelterRow, ids: string[]): Promise<Map<string, Verdict>> {
  const unaskedAll = (why: string) => {
    console.error(`drive-links: shelter ${shelter.id}: could not ask: ${redactSecrets(why)}`);
    return new Map<string, Verdict>(ids.map((id) => [id, { group: "unasked", why }]));
  };
  let token: string;
  try {
    const { data: row, error } = await db
      .from("shelter_drive_credentials")
      .select("shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, staged")
      .eq("shelter_id", shelter.id)
      .maybeSingle();
    if (error) return unaskedAll(error.message);
    const creds: DriveCredentials = await decideCredentials(row as DriveCredentialRow | null, shelter.uses_environment_google);
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
    });
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
    if (!body.access_token) return unaskedAll(`token refresh failed: ${body.error ?? res.status}`);
    token = body.access_token;
  } catch (err) {
    return unaskedAll(err instanceof Error ? err.message : String(err));
  }
  const send = async (batch: string[]) => {
    // Every retry is another request from the same budget; keep one back for the write.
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
  return (await askAll(ids, send, { attempts: 2 })) as Map<string, Verdict>;
}
