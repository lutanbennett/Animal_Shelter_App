import { DriveCredentialsError, decryptSecret } from "./drive-credentials-crypto.ts";

/**
 * The pure half of the per-shelter Drive rules: no I/O and no Next imports, so tests can load it.
 *
 * "usesEnvironment" is shelters.uses_environment_google (0467): this shelter, with no row of its own, keeps using the environment's
 * Google settings. It replaced the literal FALLBACK_SHELTER_KEY = "lanna" (#shfbk), so a shelter's key may be renamed freely.
 */

export type DriveCredentials = {
  /** Token-cache key: one cached access token per Google account. */
  cacheKey: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  source: "shelter" | "env" | "platform";
};

export type DriveCredentialRow = {
  shelter_id: string;
  oauth_client_id: string | null;
  oauth_client_secret_enc: string | null;
  refresh_token_enc: string | null;
  /** #rqv5c: consent stored but not yet the shelter's account (0435). Absent/false = live. */
  staged?: boolean | null;
};

export function fromEnv(): DriveCredentials {
  const need = (name: string) => {
    const v = process.env[name];
    if (!v) throw new DriveCredentialsError(`${name} is not configured.`);
    return v;
  };
  return {
    cacheKey: "env",
    clientId: need("GOOGLE_OAUTH_CLIENT_ID"),
    clientSecret: need("GOOGLE_OAUTH_CLIENT_SECRET"),
    refreshToken: need("GOOGLE_OAUTH_REFRESH_TOKEN"),
    source: "env",
  };
}

/**
 * The PLATFORM's own Google identity (the Cooper Jaidee account, the BACKUP_GOOGLE_OAUTH_* triple from #civwx), for files the
 * platform owns and no shelter does: the product site's pictures (#pdsit). It never falls back to a shelter's credentials or to
 * fromEnv(), because that fallback is the fault: it put the product site's files in a customer's Drive. Unset is a loud refusal that
 * says which values it wanted.
 */
export function fromPlatform(): DriveCredentials {
  const need = (name: string) => {
    const v = process.env[name];
    if (!v) throw new DriveCredentialsError(`Platform files need the platform's own Google identity (BACKUP_GOOGLE_OAUTH_*), and ${name} is not configured. They are never read or written with a shelter's account or the environment's GOOGLE_OAUTH_* identity (#pdsit).`);
    return v;
  };
  return {
    cacheKey: "platform",
    clientId: need("BACKUP_GOOGLE_OAUTH_CLIENT_ID"),
    clientSecret: need("BACKUP_GOOGLE_OAUTH_CLIENT_SECRET"),
    refreshToken: need("BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN"),
    source: "platform",
  };
}

/** The one folder platform files live in (PLATFORM_DRIVE_FOLDER_ID). Unset throws; there is no shelter root to fall back to. */
export function platformFolderId(): string {
  const v = process.env.PLATFORM_DRIVE_FOLDER_ID?.trim();
  if (!v) throw new DriveCredentialsError("PLATFORM_DRIVE_FOLDER_ID is not configured, so there is nowhere to put platform files. They never go under a shelter's Drive root (#pdsit).");
  return v;
}

/** Decrypts one stored row. Throws DriveCredentialsError if any of the three values is missing or unreadable. */
export async function credentialsFromRow(row: DriveCredentialRow): Promise<DriveCredentials> {
  if (!row.oauth_client_id || !row.oauth_client_secret_enc || !row.refresh_token_enc) {
    throw new DriveCredentialsError("This shelter's Google connection is incomplete: a client id, client secret or refresh token is missing.", "theirs");
  }
  return {
    cacheKey: row.shelter_id,
    clientId: row.oauth_client_id,
    clientSecret: await decryptSecret(row.oauth_client_secret_enc),
    refreshToken: await decryptSecret(row.refresh_token_enc),
    source: "shelter",
  };
}

/** No connection has ever been made, as opposed to one that stopped working (#drvwd): the screen says Connect, not Reconnect. */
export class DriveNeverConnectedError extends DriveCredentialsError {}

/**
 * The decision, with no I/O so it can be tested: given what the database holds for the shelter being served, which
 * credentials apply, or a refusal. `row` is that shelter's credentials row (null if none), `usesEnvironment` its shelters.uses_environment_google.
 */
export async function decideCredentials(row: DriveCredentialRow | null, usesEnvironment: boolean | null | undefined): Promise<DriveCredentials> {
  // A staged row is a consent waiting for its files to be moved: it is NOT the shelter's account yet (#rqv5c), so it is read as no row.
  if (row && !row.staged) return credentialsFromRow(row);
  if (usesEnvironment === true) return fromEnv();
  throw new DriveNeverConnectedError("This shelter has not connected a Google Drive account yet.");
}


/**
 * Which Drive folder: the shelter's own, else (the fallback shelter only) the environment's. Part 9 (#o2iyh): any other
 * shelter with no folder of its own gets null, never Lanna's folder in Lanna's Google account.
 */
export function decideRootFolder(own: string | null | undefined, usesEnvironment: boolean | null | undefined, fallback: string | null): string | null {
  const mine = own?.trim();
  if (mine) return mine;
  return usesEnvironment === true ? fallback : null;
}

/**
 * Does a consent just given stay STAGED instead of going live? Only when there is no row yet and the shelter is the fallback
 * shelter, whose files are already in the environment's account: going live at consent would strand them (#rqv5c). A shelter with
 * no Drive yet goes live at once (nothing to strand); an existing row keeps its own state, so a reconnect cannot unstage or stage it.
 */
export function stageConsent(hasRow: boolean, usesEnvironment: boolean | null | undefined): boolean {
  return !hasRow && usesEnvironment === true;
}

/**
 * A reconnect on a LIVE row (#rcwrg): what to do with the shelter's recorded folder. The old code read "this token cannot open the folder"
 * as "no folder yet" and made a new one in whatever account was chosen, repointing the shelter at an empty folder. Built from "a folder id
 * is recorded", not from the verify result, because verifyDrive throws the same sentence for a wrong account, a deleted folder and a
 * network blip, so it cannot tell them apart. Refusing is the safe side of all three: nothing is written and nothing is made.
 * "make" only when the shelter has no folder recorded at all.
 */
export function liveReconnectAction(recordedFolderId: string | null | undefined, tokenCanOpenIt: boolean): "reuse" | "make" | "refuse" {
  if (!recordedFolderId?.trim()) return "make";
  return tokenCanOpenIt ? "reuse" : "refuse";
}

/**
 * Has this shelter NEVER connected photo storage (#upbtn)? The same two facts decideCredentials() reads, answered without a throw
 * and without asking Google. A connection that exists but has stopped working is a separate question, asked of Google in photo-storage.ts.
 */
export function neverConnected(row: Pick<DriveCredentialRow, "staged"> | null, usesEnvironment: boolean | null | undefined): boolean {
  return (!row || !!row.staged) && usesEnvironment !== true;
}
