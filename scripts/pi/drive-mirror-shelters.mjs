// Which Drive accounts the nightly mirror walks, and into which folder (#mrmlt). Pure: no Drive, no database,
// no file system, so drive-mirror-shelters.test.mjs can prove every branch. drive-mirror.mjs does the I/O.
//
// One entry per shelter plus the platform, each one of:
//   { base, result: "walk", creds: { id, secret, refresh }, root }   copy it
//   { base, result: "failed", detail }                                connected, but cannot be copied: NAMED, fails the run
//   { base, result: "not-connected", detail }                         no Drive of its own: listed, does not fail the run
// The credential rule is the app's (src/lib/google/shelter-drive-decide.ts): a live (not staged) row wins; with no live
// row only the fallback shelter uses the environment's GOOGLE_OAUTH_* account and root; any other shelter has none.
import { FALLBACK_SHELTER_KEY } from "../../src/lib/google/fallback-shelter-key.ts";

/** A shelter key becomes a folder beside _mirror and _platform: it must not start with "_" or leave <dest>. */
export const safeBase = (key) => typeof key === "string" && /^[a-z0-9][a-z0-9-]*$/i.test(key);

export async function planIdentities({ shelters, rows, env, decrypt }) {
  const byShelter = new Map(rows.map((r) => [r.shelter_id, r]));
  const out = [];
  for (const s of [...shelters].sort((a, b) => String(a.key).localeCompare(String(b.key)))) {
    if (!safeBase(s.key)) {
      out.push({ base: `id-${s.id}`, result: "failed", detail: `shelter key ${JSON.stringify(s.key)} cannot be a folder name` });
      continue;
    }
    const base = s.key;
    const row = byShelter.get(s.id);
    const live = row && !row.staged;
    const fallback = s.key === FALLBACK_SHELTER_KEY;
    const root = s.drive_root_folder_id?.trim() || (fallback ? env.GOOGLE_DRIVE_ROOT_FOLDER_ID : null);
    let creds;
    if (live) {
      if (!row.oauth_client_id || !row.oauth_client_secret_enc || !row.refresh_token_enc) {
        out.push({ base, result: "failed", detail: "its Google connection is incomplete: a client id, client secret or refresh token is missing" });
        continue;
      }
      try {
        creds = { id: row.oauth_client_id, secret: await decrypt(row.oauth_client_secret_enc), refresh: await decrypt(row.refresh_token_enc) };
      } catch (e) {
        out.push({ base, result: "failed", detail: `its stored Google connection could not be read: ${e.message}` });
        continue;
      }
    } else if (fallback) {
      creds = { id: env.GOOGLE_OAUTH_CLIENT_ID, secret: env.GOOGLE_OAUTH_CLIENT_SECRET, refresh: env.GOOGLE_OAUTH_REFRESH_TOKEN };
      if (!creds.id || !creds.secret || !creds.refresh) {
        out.push({ base, result: "failed", detail: "it uses the environment's Google account, but GOOGLE_OAUTH_* is not all set in the env file" });
        continue;
      }
    } else {
      out.push({ base, result: "not-connected", detail: row?.staged ? "a Google consent is stored but staged (its files have not been moved yet)" : "no Google Drive connected" });
      continue;
    }
    if (!root) {
      out.push({ base, result: "failed", detail: "it has a Google connection but no Drive folder (shelters.drive_root_folder_id)" });
      continue;
    }
    out.push({ base, result: "walk", creds, root });
  }

  const platform = { id: env.BACKUP_GOOGLE_OAUTH_CLIENT_ID, secret: env.BACKUP_GOOGLE_OAUTH_CLIENT_SECRET, refresh: env.BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN };
  if (env.PLATFORM_DRIVE_FOLDER_ID && platform.id && platform.secret && platform.refresh) {
    out.push({ base: "_platform", result: "walk", creds: platform, root: env.PLATFORM_DRIVE_FOLDER_ID });
  } else if (env.PLATFORM_DRIVE_FOLDER_ID) {
    out.push({ base: "_platform", result: "failed", detail: "PLATFORM_DRIVE_FOLDER_ID is set but the BACKUP_GOOGLE_OAUTH_* identity is not: platform files were not mirrored" });
  }
  return out;
}
