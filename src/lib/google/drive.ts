/**
 * Google Drive access for the shelter's Google account.
 *
 * The requirements doc (Section 5.2) assumed a Google Workspace service
 * account with domain-wide delegation. The shelter's storage is a personal
 * Gmail account (lannacareforanimals@gmail.com in production; a dev account
 * during development — see docs/decisions.md), and domain-wide delegation
 * doesn't exist for personal accounts. Instead, this uses OAuth2 with a
 * refresh token obtained once (via the standard OAuth consent flow, run
 * manually against that Google account) and stored as an env var — the
 * server then acts as that account indefinitely without further per-user
 * OAuth friction.
 *
 * Deliberately talks to the Drive REST API with plain `fetch` rather than
 * the `googleapis` SDK. The SDK's HTTP layer (gaxios, on top of Node's
 * `http`/`zlib`) doesn't work on the Cloudflare Workers runtime this app
 * deploys to — the refresh-token exchange came back corrupted there, which
 * is what forced the 2026-09-19 demo onto Vercel instead. The handful of
 * endpoints this app needs (list/create/get/download/delete) are simple
 * enough that a direct client is less code than the adapter would be, and
 * it works identically under `next dev` on Node. `googleapis` remains a
 * devDependency only for the one-off local setup scripts in scripts/.
 *
 * Required env vars: GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET,
 * GOOGLE_OAUTH_REFRESH_TOKEN. See .env.example.
 */

import { driveRootFolderId } from "@/lib/shelter-settings";
import { purgeCachedPhoto } from "@/lib/photo-cache";
import { forgetFileSize, forgetFileSizes, recordFileSize } from "@/lib/storage/file-sizes";
import { DriveCredentialsError } from "./drive-credentials-crypto";
import { resolveDriveCredentials } from "./shelter-drive-credentials";
import { fromPlatform, DriveNeverConnectedError } from "./shelter-drive-decide";
import { medicalSubFolder } from "./drive-client";
import { ADOPTION_UPDATES_FOLDER, BILLS_PATH, DECEASED_ARCHIVE_FOLDER, EVENTS_PATH, MAINTENANCE_PATH, ORIGINS_PATH, PROJECTS_FOLDER, RESIDENTS_FOLDER, RESIDENT_PHOTOS_FOLDER, UPLOADS_PATH, WEBSITE_UPDATES_PATH, ZONE_WIDE_FOLDER } from "@/lib/google/drive-folders";
import { projectFolderDriveName } from "@/lib/google/drive-names";

/** Whose Google account a Drive call acts as: the shelter being served (default), or the platform (#pdsit). */
export type DriveIdentity = "acting" | "platform" | `shelter:${string}`;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

/**
 * Thrown for any non-2xx response from Google. `status` is the HTTP status
 * so callers can distinguish e.g. a 404 (file gone) from a 429/5xx.
 */
export class DriveApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "DriveApiError";
  }
}

/**
 * Drive can't be reached as the shelter's account at all: the refresh
 * token was expired or revoked, the OAuth client is gone, or the env vars
 * are missing. Nothing a staff member can do and nothing a retry fixes —
 * an admin has to mint a new token — and every upload on the environment
 * fails the same way until then. So callers say "photo storage is not
 * connected" (drive-errors.ts) instead of Google's text, which is what the
 * Shelter Friend card showed on 2026-09-25.
 */
export class DriveNotConnectedError extends DriveApiError {
  /** True when no account was ever connected (#drvwd), false when a connection exists and does not work. */
  readonly neverConnected: boolean;
  constructor(message: string, status: number, neverConnected = false) {
    super(message, status);
    this.name = "DriveNotConnectedError";
    this.neverConnected = neverConnected;
  }
}

/**
 * The token endpoint's error codes that mean the credentials themselves are
 * bad, not that Google is having a moment. invalid_grant is what the
 * expired Testing-mode token gave on 2026-09-25; invalid_client what a
 * deleted OAuth client gave on 2026-09-24.
 */
const NOT_CONNECTED_CODES = new Set(["invalid_grant", "invalid_client", "unauthorized_client"]);

async function readError(
  res: Response,
  fallback: string,
): Promise<{ message: string; code: string | null }> {
  try {
    const body = (await res.json()) as {
      error?: string | { message?: string };
      error_description?: string;
    };
    if (typeof body.error === "string") {
      // OAuth token endpoint shape: { error, error_description }.
      return {
        message: body.error_description ? `${body.error}: ${body.error_description}` : body.error,
        code: body.error,
      };
    }
    if (body.error?.message) return { message: body.error.message, code: null };
  } catch {
    // Non-JSON error body — fall through.
  }
  return { message: fallback, code: null };
}

// ---------------------------------------------------------------------------
// Access tokens
// ---------------------------------------------------------------------------

/**
 * Module-level access-token cache. Google access tokens last ~1h; refreshing
 * one per request would double the latency of every Drive call and eat into
 * the token endpoint's quota for no benefit. Module state survives across
 * requests within a Workers isolate (and a Node process), and the worst case
 * on a cold start is simply one extra refresh. Concurrent callers on a cold
 * cache share a single in-flight refresh rather than each minting a token.
 */
const cachedTokens = new Map<string, { value: string; expiresAt: number }>();
const pendingRefreshes = new Map<string, Promise<string>>();

// Refresh a minute early so a token can't expire mid-request.
const TOKEN_EXPIRY_MARGIN_MS = 60 * 1000;

/** The credentials for the shelter being served (see shelter-drive-credentials.ts); a missing or undecryptable set is "not connected". */
async function credentialsOrNotConnected(identity: DriveIdentity = "acting") {
  try {
    if (identity === "platform") return fromPlatform();
    return await resolveDriveCredentials(identity === "acting" ? undefined : identity.slice("shelter:".length));
  } catch (err) {
    if (err instanceof DriveCredentialsError) throw new DriveNotConnectedError(err.message, 500, err instanceof DriveNeverConnectedError);
    throw err;
  }
}

async function fetchAccessToken(identity: DriveIdentity = "acting"): Promise<string> {
  const creds = await credentialsOrNotConnected(identity);
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const { message, code } = await readError(res, res.statusText);
    const ErrorClass = code && NOT_CONNECTED_CODES.has(code) ? DriveNotConnectedError : DriveApiError;
    throw new ErrorClass(`Google OAuth token refresh failed: ${message}`, res.status);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new DriveApiError("Google OAuth token refresh returned no access token.", 502);
  }

  cachedTokens.set(creds.cacheKey, {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - TOKEN_EXPIRY_MARGIN_MS,
  });
  return data.access_token;
}

async function getAccessToken(identity: DriveIdentity = "acting"): Promise<string> {
  const { cacheKey } = await credentialsOrNotConnected(identity);
  const cached = cachedTokens.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.value;
  let pending = pendingRefreshes.get(cacheKey);
  if (!pending) {
    pending = fetchAccessToken(identity).finally(() => pendingRefreshes.delete(cacheKey));
    pendingRefreshes.set(cacheKey, pending);
  }
  return pending;
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export type DriveFile = {
  id: string;
  name?: string;
  mimeType?: string;
  createdTime?: string;
  parents?: string[];
  thumbnailLink?: string;
  appProperties?: Record<string, string>;
  /** Bytes, as a decimal string (Drive's int64). */
  size?: string;
};

export type DriveDownload = {
  contentType: string;
  body: ArrayBuffer;
};

/**
 * Thin authenticated wrapper over the Drive v3 REST API, exposing only the
 * operations this app uses. Instances are cheap (no state beyond the shared
 * token cache above), so `getDriveClient()` per request is fine.
 */
export class DriveClient {
  constructor(private readonly identity: DriveIdentity = "acting") {}

  private async request(url: string, init: RequestInit = {}): Promise<Response> {
    const token = await getAccessToken(this.identity);
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);

    const res = await fetch(url, { ...init, headers });
    if (!res.ok) {
      throw new DriveApiError(
        `Drive API ${init.method ?? "GET"} ${new URL(url).pathname} failed: ${(await readError(res, res.statusText)).message}`,
        res.status,
      );
    }
    return res;
  }

  /** `files.list` — see https://developers.google.com/drive/api/reference/rest/v3/files/list */
  async listFiles(params: {
    q: string;
    fields: string;
    orderBy?: string;
    pageSize?: number;
  }): Promise<DriveFile[]> {
    const search = new URLSearchParams({
      q: params.q,
      fields: params.fields,
      spaces: "drive",
    });
    if (params.orderBy) search.set("orderBy", params.orderBy);
    if (params.pageSize) search.set("pageSize", String(params.pageSize));

    const res = await this.request(`${DRIVE_API}/files?${search}`);
    const data = (await res.json()) as { files?: DriveFile[] };
    return data.files ?? [];
  }

  /** Metadata-only `files.create`, used for folders. */
  async createFolder(name: string, parentId: string): Promise<DriveFile> {
    const res = await this.request(`${DRIVE_API}/files?fields=id`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ name, mimeType: FOLDER_MIME_TYPE, parents: [parentId] }),
    });
    return (await res.json()) as DriveFile;
  }

  /**
   * Multipart `files.create` (metadata + content in one request), the
   * documented upload path for files under ~5MB — plenty for the photos and
   * scanned lab reports this app handles. The body is assembled as a Blob so
   * binary content is passed through untouched, with no Node `Buffer` or
   * `stream` dependency.
   */
  async uploadFile(params: {
    name: string;
    mimeType: string;
    parentId: string;
    content: Blob | ArrayBuffer | Uint8Array;
  }): Promise<DriveFile> {
    const boundary = `drive-multipart-${crypto.randomUUID()}`;
    const body = new Blob([
      `--${boundary}\r\n` +
        "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
        JSON.stringify({ name: params.name, parents: [params.parentId] }) +
        "\r\n",
      `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
      params.content as BlobPart,
      `\r\n--${boundary}--`,
    ]);

    const res = await this.request(
      `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`,
      {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body,
      },
    );
    const created = (await res.json()) as DriveFile;
    const { content } = params;
    await this.recordSize(created.id, content instanceof Blob ? content.size : content.byteLength);
    return created;
  }

  /** Notes a file's bytes against the shelter being served (the storage gauge, #shqta). The platform's own files are no shelter's. */
  async recordSize(fileId: string, sizeBytes: number): Promise<void> {
    if (this.identity === "acting") await recordFileSize(fileId, sizeBytes);
  }

  /**
   * Media-only `files.update` — replaces a file's bytes, keeping its ID (and
   * so every link and stored reference to it). Used to regenerate the
   * deceased archive's summary PDF / index page in place rather than
   * littering the folder with dated copies.
   */
  async updateFileContent(params: {
    fileId: string;
    mimeType: string;
    content: Blob | ArrayBuffer | Uint8Array;
  }): Promise<DriveFile> {
    const res = await this.request(
      `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(params.fileId)}?uploadType=media&fields=id`,
      {
        method: "PATCH",
        headers: { "Content-Type": params.mimeType },
        body: params.content as BodyInit,
      },
    );
    const updated = (await res.json()) as DriveFile;
    const { content } = params;
    await this.recordSize(params.fileId, content instanceof Blob ? content.size : content.byteLength);
    return updated;
  }

  /**
   * Metadata `files.update` with addParents/removeParents — Drive's "move".
   * The file keeps its ID, which is why storing Drive IDs rather than paths
   * survives the deceased-archive move (requirements doc, Section 5.2).
   */
  async moveFile(params: {
    fileId: string;
    addParents: string;
    removeParents?: string;
    /** Rename in the same request — a maintenance job's folder tracks its title. */
    name?: string;
  }): Promise<DriveFile> {
    const search = new URLSearchParams({
      addParents: params.addParents,
      fields: "id, parents",
    });
    if (params.removeParents) search.set("removeParents", params.removeParents);

    const res = await this.request(
      `${DRIVE_API}/files/${encodeURIComponent(params.fileId)}?${search}`,
      params.name
        ? {
            method: "PATCH",
            headers: { "Content-Type": "application/json; charset=UTF-8" },
            body: JSON.stringify({ name: params.name }),
          }
        : { method: "PATCH" },
    );
    return (await res.json()) as DriveFile;
  }

  /**
   * `files.copy` into one folder: a second Drive file with its own ID and the same bytes. Used when one photo is
   * assigned to several residents (0218): every resident gets a file of their own, because delete, refile and
   * set-profile-photo all assume one file is one attachment.
   */
  async copyFile(fileId: string, parentId: string, name?: string): Promise<DriveFile> {
    const res = await this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}/copy?fields=id,size`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ parents: [parentId], ...(name ? { name } : {}) }),
    });
    const copy = (await res.json()) as DriveFile;
    if (copy.size) await this.recordSize(copy.id, Number(copy.size));
    return copy;
  }

  /** Metadata `files.update` changing only appProperties; a null value removes the key. */
  async setAppProperties(fileId: string, appProperties: Record<string, string | null>): Promise<void> {
    await this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ appProperties }),
    });
  }

  /** Metadata `files.update` changing only the name. */
  async renameFile(fileId: string, name: string): Promise<DriveFile> {
    const res = await this.request(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ name }),
      },
    );
    return (await res.json()) as DriveFile;
  }

  /**
   * Opens a resumable upload session (Drive's "resumable" upload type) and returns its address. The address is
   * the credential: whoever holds it can send this one file's bytes and nothing else, so it goes to the browser,
   * which sends the file to Drive in chunks. `origin` is sent as the Origin header because Drive only gives the
   * browser's cross-origin chunk requests CORS headers for the origin that opened the session.
   */
  async startResumableUpload(params: {
    name: string;
    mimeType: string;
    parentId: string;
    size: number;
    origin: string;
    /** Private to this app's Drive client; the browser sending the bytes cannot change it. */
    appProperties?: Record<string, string>;
  }): Promise<string> {
    const res = await this.request(`${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": params.mimeType,
        "X-Upload-Content-Length": String(params.size),
        Origin: params.origin,
      },
      body: JSON.stringify({ name: params.name, parents: [params.parentId], appProperties: params.appProperties }),
    });
    const location = res.headers.get("location");
    if (!location) throw new DriveApiError("Drive returned no upload address.", 502);
    return location;
  }

  /**
   * `files.get` with `alt=media` and the caller's Range header. The response is Drive's own (200, or 206 with
   * Content-Range) with its body unread, so a video streams to the player instead of into memory.
   */
  async streamFile(fileId: string, range: string | null): Promise<Response> {
    return this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
      headers: range ? { Range: range } : {},
    });
  }

  /** `about.get` storageQuota: bytes used and the limit (absent on an unlimited account). */
  async getStorageQuota(): Promise<{ limit: number | null; usage: number }> {
    const res = await this.request(`${DRIVE_API}/about?fields=storageQuota`);
    const q = ((await res.json()) as { storageQuota?: { limit?: string; usage?: string } }).storageQuota ?? {};
    return { limit: q.limit ? Number(q.limit) : null, usage: Number(q.usage ?? 0) };
  }

  /** `files.get` for metadata. */
  async getFile(fileId: string, fields: string): Promise<DriveFile> {
    const res = await this.request(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`,
    );
    return (await res.json()) as DriveFile;
  }

  /**
   * `files.get` with `alt=media` — the file's bytes. Unlike the old SDK
   * path, `fetch` exposes the response headers, so the content type comes
   * back from the same request rather than needing a second metadata call.
   */
  async downloadFile(fileId: string): Promise<DriveDownload> {
    const res = await this.request(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    );
    return {
      contentType: res.headers.get("content-type") || "application/octet-stream",
      body: await res.arrayBuffer(),
    };
  }

  /**
   * Drive's own rendition of an image, scaled so its longer side is `size`
   * pixels. Drive renders these for formats nothing else here can read
   * (HEIC from phones) and serves them as JPEG, so this is the way to get a
   * small, embeddable copy of any photo. Null when Drive has no thumbnail
   * for the file (not yet generated, or not an image).
   *
   * `thumbnailLink` is a short-lived googleusercontent.com URL ending in a
   * size suffix (`=s220`); the suffix is rewritten to ask for `size`.
   * It is tried with this client's token first and then bare, since for
   * some files the link is pre-signed and for others it wants the token.
   */
  async downloadThumbnail(
    fileId: string,
    size: number,
    options: { webp?: boolean } = {},
  ): Promise<DriveDownload | null> {
    const { thumbnailLink } = await this.getFile(fileId, "thumbnailLink");
    if (!thumbnailLink) return null;
    const url = thumbnailLink.replace(/=s\d+$/, `=s${size}${options.webp ? "-rw" : ""}`);
    // Without an Accept header googleusercontent may answer with WebP,
    // which the PDF renderer can't embed — so JPEG/PNG stays the default and
    // WebP is asked for by name, only by the public photo route for a
    // browser that sent Accept: image/webp. The archive never passes it.
    const accept = { Accept: options.webp ? "image/webp,image/jpeg,image/png" : "image/jpeg,image/png" };

    let res = await fetch(url, {
      headers: { ...accept, Authorization: `Bearer ${await getAccessToken(this.identity)}` },
    });
    if (!res.ok) res = await fetch(url, { headers: accept });
    if (!res.ok) {
      throw new DriveApiError(`Drive thumbnail for ${fileId} failed: ${res.status}`, res.status);
    }
    return {
      contentType: res.headers.get("content-type") || "application/octet-stream",
      body: await res.arrayBuffer(),
    };
  }

  /**
   * `files.update` with `trashed: true` — Drive's trash, restorable from
   * drive.google.com for 30 days. Used where a file is replaced or removed
   * from the Website page, so a bad replacement can be undone
   * (docs/decisions.md, 2026-09-26).
   */
  async trashFile(fileId: string): Promise<void> {
    await this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ trashed: true }),
    });
    await purgeCachedPhoto(fileId);
    await forgetFileSize(fileId);
  }

  /**
   * Trashes a folder and takes everything under it off the size ledger and out of the photo cache too (#stkjb t11):
   * Drive bins the contents with the folder, but only the folder's own id was being forgotten. The contents are listed
   * BEFORE the trash, best effort: a listing that fails never stops the folder being binned (the change list, which
   * names every file under a binned folder, catches up that night).
   */
  async trashFolder(folderId: string): Promise<void> {
    const inside: string[] = [];
    try {
      const folders = [folderId];
      for (let i = 0; i < folders.length; i++) {
        let pageToken = "";
        do {
          const q = new URLSearchParams({
            q: `'${folders[i].replace(/['\\]/g, "\\$&")}' in parents and trashed = false`,
            fields: "nextPageToken, files(id, mimeType)",
            pageSize: "1000",
            spaces: "drive",
          });
          if (pageToken) q.set("pageToken", pageToken);
          const res = await this.request(`${DRIVE_API}/files?${q}`);
          const data = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string };
          for (const f of data.files ?? []) (f.mimeType === FOLDER_MIME_TYPE ? folders : inside).push(f.id);
          pageToken = data.nextPageToken ?? "";
        } while (pageToken);
      }
    } catch (err) {
      console.warn("storage ledger: folder contents not listed", err instanceof Error ? err.message : err);
    }
    await this.trashFile(folderId);
    for (const id of inside) await purgeCachedPhoto(id);
    await forgetFileSizes(inside);
  }

  /** `files.delete` — permanent, skips the trash. */
  async deleteFile(fileId: string): Promise<void> {
    await this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
    });
    await purgeCachedPhoto(fileId);
    await forgetFileSize(fileId);
  }
}

export function getDriveClient(identity: DriveIdentity = "acting"): DriveClient {
  return new DriveClient(identity);
}

/** A client acting as the PLATFORM's Google account (BACKUP_GOOGLE_OAUTH_*), never a shelter's. Throws, naming the missing value, if it is not configured. */
export function getPlatformDriveClient(): DriveClient {
  return new DriveClient("platform");
}

export type DriveConnectionCheck =
  | { ok: true }
  | { ok: false; notConnected: boolean; neverConnected?: boolean; detail: string };

/**
 * Can the app act as the shelter's Drive account right now? For the
 * Settings page, so an expired token is seen before a user hits it
 * (scripts/check-drive-token.mjs asks the same of an env file). Mints a
 * fresh access token rather than trusting the cache, which can outlive a
 * revoked refresh token by up to an hour, then reads the root folder, so
 * a missing or trashed GOOGLE_DRIVE_ROOT_FOLDER_ID shows up too.
 */
export async function checkDriveConnection(): Promise<DriveConnectionCheck> {
  try {
    await fetchAccessToken();
    const rootId = await driveRootFolderId();
    if (!rootId) {
      return { ok: false, notConnected: true, detail: "GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured." };
    }
    const root = (await getDriveClient().getFile(rootId, "id, trashed")) as { trashed?: boolean };
    if (root.trashed) {
      return { ok: false, notConnected: true, detail: "The Drive root folder is in the trash." };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      notConnected: err instanceof DriveNotConnectedError,
      neverConnected: err instanceof DriveNotConnectedError && err.neverConnected,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

// ---------------------------------------------------------------------------
// Folder-tree helpers
// ---------------------------------------------------------------------------

/**
 * Finds a folder by exact name under a parent, creating it if it doesn't
 * exist. Used to build out the Residents/<Name> (<ID>)/Photos/ tree without
 * duplicating folders on repeated calls.
 *
 * If more than one match exists (e.g. two concurrent requests both created
 * one before either could see the other's), deterministically picks the
 * oldest rather than creating yet another — self-healing against races
 * instead of compounding them. The main defense against the race itself is
 * upstream (the upload UI sends files one at a time), since this
 * check-then-create can't be made fully atomic against Drive.
 */
/** Walks a path of folder names below parentId, creating what is missing, and returns the last folder's id. */
export async function findOrCreateFolderPath(drive: DriveClient, parentId: string, path: readonly string[]): Promise<string> {
  let id = parentId;
  for (const name of path) id = await findOrCreateFolder(drive, id, name);
  return id;
}

export async function findOrCreateFolder(
  drive: DriveClient,
  parentId: string,
  name: string,
): Promise<string> {
  const escapedName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const files = await drive.listFiles({
    q: `'${parentId}' in parents and name = '${escapedName}' and mimeType = '${FOLDER_MIME_TYPE}' and trashed = false`,
    fields: "files(id, name, createdTime)",
    orderBy: "createdTime",
  });

  const existing = files[0]?.id;
  if (existing) return existing;

  const created = await drive.createFolder(name, parentId);
  if (!created.id) {
    throw new Error(`Failed to create Drive folder "${name}".`);
  }
  return created.id;
}

/**
 * "<Name> (<ID>)" — the per-resident folder name staff already know.
 * Slashes can't appear in a Drive path segment, so they become hyphens.
 */
function residentFolderName(resident: { name: string; resident_code: string }): string {
  return `${resident.name.trim().replace(/\//g, "-")} (${resident.resident_code})`;
}

/**
 * Resolves the Drive folder ID for a resident's "<Name> (<ID>)" folder,
 * reusing the cached resident.drive_folder_id when present instead of
 * searching Drive by name on every call. Shared by every per-resident
 * subtree (Photos, Blood Tests, ...) so the residentFolderId-resolution
 * logic — and its cache-write-back responsibility — lives in one place.
 */
async function ensureResidentFolder(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
): Promise<{ residentFolderId: string; isNewResidentFolder: boolean }> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }

  if (resident.drive_folder_id) {
    return { residentFolderId: resident.drive_folder_id, isNewResidentFolder: false };
  }

  const residentsRootId = await findOrCreateFolder(drive, rootId, RESIDENTS_FOLDER);
  const residentFolderId = await findOrCreateFolder(
    drive,
    residentsRootId,
    residentFolderName(resident),
  );
  return { residentFolderId, isNewResidentFolder: true };
}

/**
 * Ensures Residents/<Name> (<ID>)/Photos/<Category>/<yyyy>/ exists for a
 * resident. One folder per year: the month and day are in the file's name
 * (drive-names.ts). `isoDate` is the day the photo was taken.
 */
export async function ensureResidentPhotosFolder(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
  category: string,
  isoDate: string,
): Promise<{ residentFolderId: string; uploadFolderId: string; isNewResidentFolder: boolean }> {
  const { residentFolderId, isNewResidentFolder } = await ensureResidentFolder(drive, resident);
  const uploadFolderId = await findOrCreateFolderPath(drive, residentFolderId, [RESIDENT_PHOTOS_FOLDER, category, isoDate.slice(0, 4)]);
  return { residentFolderId, uploadFolderId, isNewResidentFolder };
}

/**
 * Ensures Residents/<Name> (<ID>)/Medical/<yyyy>/<MMDD>/ exists: what was
 * done to the animal that day, blood tests and procedures together
 * (walked with Lutan, 2026-12-10). The day is always known; a clinic visit
 * often is not.
 */
export async function ensureResidentMedicalFolder(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
  isoDate: string,
): Promise<{ residentFolderId: string; uploadFolderId: string; isNewResidentFolder: boolean }> {
  const { residentFolderId, isNewResidentFolder } = await ensureResidentFolder(drive, resident);
  const uploadFolderId = await findOrCreateFolderPath(drive, residentFolderId, medicalSubFolder(isoDate).split("/"));
  return { residentFolderId, uploadFolderId, isNewResidentFolder };
}

/**
 * Ensures Residents/<Name> (<ID>)/Adoption updates/<YYYYMMDD>/ exists for a
 * resident: photos an adopter sent, one folder per date the news arrived,
 * beside Photos/ rather than inside it so the shelter's own photos and the
 * adopter's never share a folder (0097).
 */
export async function ensureResidentAdoptionUpdateFolder(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
  yyyymmdd: string,
): Promise<{ residentFolderId: string; uploadFolderId: string; isNewResidentFolder: boolean }> {
  const { residentFolderId, isNewResidentFolder } = await ensureResidentFolder(drive, resident);

  const updatesFolderId = await findOrCreateFolder(drive, residentFolderId, ADOPTION_UPDATES_FOLDER);
  const uploadFolderId = await findOrCreateFolder(drive, updatesFolderId, yyyymmdd);

  return { residentFolderId, uploadFolderId, isNewResidentFolder };
}

/**
 * Uploads a file into a folder. Deliberately does NOT grant "anyone with
 * the link" access the way earlier versions of this function did — photos
 * are now only ever served through this app's own image proxy
 * (src/app/api/photos/[fileId]/route.ts, via driveImageUrl() in
 * drive-client.ts), which reads them with this same OAuth client. Keeping
 * files un-shared closes off the direct drive.google.com/thumbnail URL as
 * an access path entirely, so it can't be hit in a way that bypasses the
 * proxy's caching and re-trips Drive's undocumented per-file throttle (see
 * docs/decisions.md).
 *
 * `content` can be the uploaded `File` itself (a Blob) — no need to buffer
 * it first.
 *
 * Note: files uploaded before this change are still "anyone with the
 * link" — revoking those permissions retroactively is a separate cleanup
 * task, not done here.
 */
export async function uploadImageToFolder(
  drive: DriveClient,
  folderId: string,
  file: { name: string; mimeType: string; content: Blob | ArrayBuffer | Uint8Array },
): Promise<string> {
  const created = await drive.uploadFile({
    name: file.name,
    mimeType: file.mimeType,
    parentId: folderId,
    content: file.content,
  });

  if (!created.id) {
    throw new Error("Failed to upload file to Drive.");
  }

  return created.id;
}

/**
 * Does Drive hold the whole of a file just uploaded? Read back before the
 * file it replaces is trashed, so a replace never leaves the page pointing
 * at nothing and the old copy gone. Throws when it does not match.
 */
export async function confirmUploaded(
  drive: DriveClient,
  fileId: string,
  expectedBytes: number,
): Promise<void> {
  const { size } = await drive.getFile(fileId, "id, size");
  if (Number(size) !== expectedBytes) {
    throw new Error(
      `Drive holds ${size ?? "no"} bytes of ${fileId}; ${expectedBytes} were sent.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Enclosure maintenance
// ---------------------------------------------------------------------------

/**
 * Where maintenance files live:
 *
 *   Projects/Shelter Projects/Enclosure Maintenance/<Zone>/<Enclosure>/<M-0001 Title>/<file>
 *
 * The layout was set by the user so that staff can browse jobs in Drive by
 * where they are. There is no status level (#drtre t12). A zone-wide job (no enclosure)
 * sits under a fixed "Zone-wide" segment in place of the enclosure name so
 * every job folder is the same depth.
 */

/** A Drive path segment: slashes aren't allowed, and trailing space isn't kept. */
function driveSegment(name: string): string {
  return name.trim().replace(/\//g, "-") || "—";
}

/** "M-0001 Fix gate latch" — the job's own folder. */
export function maintenanceJobFolderName(job: { job_code: string; title: string }): string {
  return driveSegment(`${job.job_code} ${job.title}`);
}

export type MaintenanceFolderJob = {
  job_code: string;
  title: string;
  zone_name: string;
  enclosure_name: string | null;
  drive_folder_id: string | null;
};

/**
 * Makes sure the job's folder exists and sits under the right
 * .../<Zone>/<Enclosure>/ for the job as it is *now*, moving (and
 * renaming) it if it doesn't. Called on every upload and every
 * change to the job, so a move that failed mid-way — Drive 5xx after the database was
 * updated — is put right by whichever comes next: the folder's current
 * parents are read from Drive rather than assumed from the old values.
 *
 * Returns `isNew` when a folder was created, so the caller can cache its ID
 * on the row the way residents.drive_folder_id is.
 */
export async function syncMaintenanceJobFolder(
  drive: DriveClient,
  job: MaintenanceFolderJob,
): Promise<{ folderId: string; isNew: boolean }> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }

  let parentId = rootId;
  for (const segment of [
    ...MAINTENANCE_PATH,
    driveSegment(job.zone_name),
    job.enclosure_name ? driveSegment(job.enclosure_name) : ZONE_WIDE_FOLDER,
  ]) {
    parentId = await findOrCreateFolder(drive, parentId, segment);
  }
  const placeFolderId = parentId;
  const name = maintenanceJobFolderName(job);

  if (job.drive_folder_id) {
    let existing: DriveFile | null = null;
    try {
      existing = await drive.getFile(job.drive_folder_id, "id, name, parents");
    } catch (error) {
      // Deleted by hand in Drive: fall through and create a fresh one.
      if (!(error instanceof DriveApiError) || error.status !== 404) throw error;
    }

    if (existing) {
      const parents = existing.parents ?? [];
      const inPlace = parents.includes(placeFolderId);
      if (inPlace) {
        if (existing.name !== name) await drive.renameFile(existing.id, name);
      } else {
        await drive.moveFile({
          fileId: existing.id,
          addParents: placeFolderId,
          removeParents: parents.join(","),
          name: existing.name === name ? undefined : name,
        });
      }
      return { folderId: existing.id, isNew: false };
    }
  }

  const folderId = await findOrCreateFolder(drive, placeFolderId, name);
  return { folderId, isNew: true };
}

// ---------------------------------------------------------------------------
// Deceased archive
// ---------------------------------------------------------------------------

/**
 * Moves a resident's folder from `Residents/` to `Residents/Deceased/`,
 * creating either folder (and the resident's own, for a resident that never
 * had a file uploaded) if it doesn't exist yet.
 *
 * A Drive move re-parents the folder rather than copying it, so the folder —
 * and every file inside it — keeps its ID. Nothing stored in the database
 * needs rewriting, and every photo already on a resident page keeps
 * resolving through the image proxy after the move. That's precisely why
 * the requirements doc (Section 5.2) says to store Drive IDs, not paths.
 *
 * Safe to re-run: a folder already sitting in the archive is left alone, so
 * a retry after a half-finished archive (Drive 5xx between the move and the
 * uploads) doesn't move anything twice.
 */
export async function moveResidentFolderToDeceasedArchive(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
): Promise<{ residentFolderId: string; archiveFolderId: string; alreadyArchived: boolean }> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }

  const residentsRootId = await findOrCreateFolder(drive, rootId, RESIDENTS_FOLDER);
  const archiveFolderId = await findOrCreateFolder(
    drive,
    residentsRootId,
    DECEASED_ARCHIVE_FOLDER,
  );

  // Look in the archive before the live tree: after a partial run the folder
  // can already be archived while the database never got told, and
  // ensureResidentFolder() would happily create a second, empty folder under
  // Residents/ in that case.
  const residentFolderId =
    resident.drive_folder_id ??
    (await findFolderByName(drive, archiveFolderId, residentFolderName(resident))) ??
    (await ensureResidentFolder(drive, resident)).residentFolderId;

  const folder = await drive.getFile(residentFolderId, "id, parents");
  const parents = folder.parents ?? [];
  if (parents.includes(archiveFolderId)) {
    return { residentFolderId, archiveFolderId, alreadyArchived: true };
  }

  await drive.moveFile({
    fileId: residentFolderId,
    addParents: archiveFolderId,
    removeParents: parents.join(","),
  });

  return { residentFolderId, archiveFolderId, alreadyArchived: false };
}

/**
 * The reverse of moveResidentFolderToDeceasedArchive(), for a death
 * recorded in error: Residents/Deceased/<Name> (<ID>)/ goes back under
 * Residents/. Same ID-first, then name-in-the-archive lookup, and the same
 * no-op when the folder is already where it should be — a retry after a
 * failed run must be safe. Returns null when there is no folder to move
 * (nothing was ever uploaded for this resident and the archive never got
 * as far as creating one).
 */
export async function moveResidentFolderOutOfDeceasedArchive(
  drive: DriveClient,
  resident: { name: string; resident_code: string; drive_folder_id: string | null },
): Promise<{ residentFolderId: string; wasArchived: boolean } | null> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }

  const residentsRootId = await findOrCreateFolder(drive, rootId, RESIDENTS_FOLDER);
  const archiveFolderId = await findFolderByName(
    drive,
    residentsRootId,
    DECEASED_ARCHIVE_FOLDER,
  );

  const residentFolderId =
    resident.drive_folder_id ??
    (archiveFolderId
      ? await findFolderByName(drive, archiveFolderId, residentFolderName(resident))
      : null);
  if (!residentFolderId) return null;

  const folder = await drive.getFile(residentFolderId, "id, parents");
  const parents = folder.parents ?? [];
  if (!archiveFolderId || !parents.includes(archiveFolderId)) {
    return { residentFolderId, wasArchived: false };
  }

  await drive.moveFile({
    fileId: residentFolderId,
    addParents: residentsRootId,
    removeParents: parents.join(","),
  });

  return { residentFolderId, wasArchived: true };
}

/** Folder ID by exact name under a parent, or null. Never creates. */
async function findFolderByName(
  drive: DriveClient,
  parentId: string,
  name: string,
): Promise<string | null> {
  const escapedName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const files = await drive.listFiles({
    q: `'${parentId}' in parents and name = '${escapedName}' and mimeType = '${FOLDER_MIME_TYPE}' and trashed = false`,
    fields: "files(id, name, createdTime)",
    orderBy: "createdTime",
  });
  return files[0]?.id ?? null;
}

/**
 * Writes a generated file (the deceased summary PDF, the offline index
 * page) into a folder, replacing the previous version in place where there
 * is one so regenerating an archive doesn't leave stale duplicates beside
 * it. Matches on the recorded file ID first, then on the file name — the
 * latter covers an archive whose first attempt uploaded the file but failed
 * before the ID was recorded.
 */
export async function upsertGeneratedFile(
  drive: DriveClient,
  folderId: string,
  file: {
    name: string;
    mimeType: string;
    content: Blob | ArrayBuffer | Uint8Array;
    existingFileId?: string | null;
  },
): Promise<string> {
  const existingId =
    file.existingFileId ?? (await findFileByName(drive, folderId, file.name));

  if (existingId) {
    try {
      await drive.updateFileContent({
        fileId: existingId,
        mimeType: file.mimeType,
        content: file.content,
      });
      return existingId;
    } catch (error) {
      // A recorded ID can point at a file someone deleted in Drive by hand.
      // Fall through to a fresh upload rather than failing the archive.
      if (!(error instanceof DriveApiError) || error.status !== 404) throw error;
    }
  }

  const created = await drive.uploadFile({
    name: file.name,
    mimeType: file.mimeType,
    parentId: folderId,
    content: file.content,
  });
  if (!created.id) {
    throw new Error(`Failed to upload "${file.name}" to Drive.`);
  }
  return created.id;
}

/** Non-folder file ID by exact name under a parent, or null. */
async function findFileByName(
  drive: DriveClient,
  parentId: string,
  name: string,
): Promise<string | null> {
  const escapedName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const files = await drive.listFiles({
    q: `'${parentId}' in parents and name = '${escapedName}' and mimeType != '${FOLDER_MIME_TYPE}' and trashed = false`,
    fields: "files(id, name, createdTime)",
    orderBy: "createdTime",
  });
  return files[0]?.id ?? null;
}

export { driveImageUrl } from "./drive-client";

// ---------------------------------------------------------------------------
// Project folders
// ---------------------------------------------------------------------------

/**
 * Where project files live:
 *
 *   Projects/<Category>/<user folder>/<user folder…>/<file>
 *
 * The Drive tree mirrors the project_folders tree exactly — the user's
 * requirement is that staff can browse Drive and the app and see the same
 * folders. A category's folder ("Projects/Shelter Projects") is found by
 * name, never recreated, because maintenance already keeps its jobs under
 * Projects/Shelter Projects/Enclosure Maintenance/ (syncMaintenanceJobFolder).
 */

/** The Drive segment for a project folder — its date and name, made Drive-safe. */
export function projectFolderSegment(name: string, projectDate: string | null): string {
  return driveSegment(projectFolderDriveName(name, projectDate));
}

/**
 * A project folder with the chain of ancestors above it, root first
 * (category … parent). Each carries its cached Drive ID so a resolved
 * ancestor costs no Drive calls.
 */
export type ProjectFolderChain = {
  id: string;
  name: string;
  project_date: string | null;
  drive_folder_id: string | null;
}[];

/**
 * Ensures the Drive folder for the *last* entry in `chain` exists at
 * Projects/<each ancestor>/…, creating any missing level on the way down.
 * Returns the Drive IDs of every level that had none cached, so the caller
 * can write them back to the rows (each is a one-time lookup otherwise).
 *
 * A cached ID is trusted without a Drive round-trip — a Drive move or
 * rename keeps a folder's ID. A folder deleted by hand shows up as a 404
 * on the next upload; the caller (src/lib/projects/drive-sync.ts) clears
 * the cached ID and calls this again so the level is re-found by name.
 */
export async function ensureProjectFolderPath(
  drive: DriveClient,
  chain: ProjectFolderChain,
): Promise<{ folderId: string; resolvedIds: Map<string, string> }> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }

  const resolvedIds = new Map<string, string>();
  let parentId = await findOrCreateFolder(drive, rootId, PROJECTS_FOLDER);

  for (const level of chain) {
    if (level.drive_folder_id) {
      parentId = level.drive_folder_id;
      continue;
    }
    parentId = await findOrCreateFolder(drive, parentId, projectFolderSegment(level.name, level.project_date));
    resolvedIds.set(level.id, parentId);
  }

  return { folderId: parentId, resolvedIds };
}

/**
 * Renames a project folder's Drive folder to match its row. A folder that
 * has never been synced (no cached ID) needs nothing — it will be created
 * under its current name on the first upload.
 */
export async function renameProjectDriveFolder(
  drive: DriveClient,
  driveFolderId: string,
  name: string,
  projectDate: string | null,
): Promise<void> {
  await drive.renameFile(driveFolderId, projectFolderSegment(name, projectDate));
}

/**
 * Moves a project folder's Drive folder under its new parent's Drive
 * folder. The folder keeps its ID, so nothing recorded against it (the
 * files inside, the cached ID on its own row) changes.
 */
export async function moveProjectDriveFolder(
  drive: DriveClient,
  driveFolderId: string,
  newParentDriveFolderId: string,
): Promise<void> {
  const existing = await drive.getFile(driveFolderId, "id, parents");
  const parents = existing.parents ?? [];
  if (parents.includes(newParentDriveFolderId)) return;
  await drive.moveFile({
    fileId: driveFolderId,
    addParents: newParentDriveFolderId,
    removeParents: parents.join(","),
  });
}

/** Bills/<year>/<month>/ for a YYYY-MM-DD day (docs/decisions/2026-10-12-bills-inbox.md). */
export async function ensureBillsFolder(drive: DriveClient, path: string[]): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  // path comes from billFolderPath() (bills/date-precision.ts): the bill's own date, [yyyy, yyyy-mm], [yyyy] or ["Undated"] (#bldat).
  return findOrCreateFolderPath(drive, rootId, [...BILLS_PATH, ...path]);
}

// ---------------------------------------------------------------------------
// Fundraising events (0314)
// ---------------------------------------------------------------------------

/**
 * Where an event's photos live: Events/<year>/<YYYY-MM-DD Title>/. Dated so Drive sorts it as the calendar does, and
 * kept apart from Projects/ on purpose: a project folder the event links to is NOT its gallery (0312).
 */
export async function ensureEventFolder(drive: DriveClient, event: { event_date: string; title: string }): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  const eventsId = await findOrCreateFolderPath(drive, rootId, EVENTS_PATH);
  const yearId = await findOrCreateFolder(drive, eventsId, event.event_date.slice(0, 4));
  return findOrCreateFolder(drive, yearId, driveSegment(`${event.event_date} ${event.title}`));
}

/** Projects/Origins/<origin name>: where an origin's photos and videos are filed (0609, #ostry). */
export async function ensureOriginFolder(drive: DriveClient, origin: { name: string }): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  const originsId = await findOrCreateFolderPath(drive, rootId, ORIGINS_PATH);
  return findOrCreateFolder(drive, originsId, driveSegment(origin.name));
}

// ---------------------------------------------------------------------------
// Upload centre staging (#updct)
// ---------------------------------------------------------------------------

/** Uploads/<yyyy-mm>: where a file waits between "stored" and "filed". The activity's own action moves it out (moveFile keeps the id). */
export async function ensureUploadsFolder(drive: DriveClient, yyyyMm: string): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  const uploadsId = await findOrCreateFolderPath(drive, rootId, UPLOADS_PATH);
  return findOrCreateFolder(drive, uploadsId, yyyyMm);
}

/** `Medical inbox/<yyyy-mm>`: where an emailed medical document waits until a person files it (#mdocs). Its own folder, never Bills. */
export async function ensureMedicalInboxFolder(drive: DriveClient, yyyyMm: string): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  const parentId = await findOrCreateFolderPath(drive, rootId, ["Medical inbox"]);
  return findOrCreateFolder(drive, parentId, yyyyMm);
}

// ---------------------------------------------------------------------------
// Anonymous website updates (#adupd, 0482)
// ---------------------------------------------------------------------------

/**
 * `Website updates/<yyyy-mm>`: where a photo sent by a stranger through the anonymous form on the adoption page waits
 * between "uploaded" and "attached to an animal". The attach action moves it into the resident's own adoption-update
 * folder and the file keeps its id, exactly as the upload centre does (ensureUploadsFolder, #updct).
 *
 * It is deliberately its own top-level folder rather than a corner of `Uploads/`: every file in it arrived with no
 * account behind it, so an abusive batch is one folder a person can look at and empty.
 */
export async function ensureWebsiteUpdatesFolder(drive: DriveClient, yyyyMm: string): Promise<string> {
  const rootId = await driveRootFolderId();
  if (!rootId) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  }
  const parentId = await findOrCreateFolderPath(drive, rootId, WEBSITE_UPDATES_PATH);
  return findOrCreateFolder(drive, parentId, yyyyMm);
}
