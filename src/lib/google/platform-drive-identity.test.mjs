import test from "node:test";
import assert from "node:assert/strict";
import { decideCredentials, fromEnv, fromPlatform, platformFolderId } from "./shelter-drive-decide.ts";

// #pdsit: platform files are read and written as the platform's own Google account, and never fall back to a shelter's or the environment's.
const KEYS = ["BACKUP_GOOGLE_OAUTH_CLIENT_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_SECRET", "BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN", "PLATFORM_DRIVE_FOLDER_ID"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
process.env.GOOGLE_OAUTH_CLIENT_ID = "env-id";
process.env.GOOGLE_OAUTH_CLIENT_SECRET = "env-secret";
process.env.GOOGLE_OAUTH_REFRESH_TOKEN = "env-refresh";
const set = () => { process.env.BACKUP_GOOGLE_OAUTH_CLIENT_ID = "plat-id"; process.env.BACKUP_GOOGLE_OAUTH_CLIENT_SECRET = "plat-secret"; process.env.BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN = "plat-refresh"; process.env.PLATFORM_DRIVE_FOLDER_ID = "PLATFORMFOLDER123"; };
const unset = () => { for (const k of KEYS) delete process.env[k]; };
test.after(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

test("the platform identity is the BACKUP_GOOGLE_OAUTH_* triple, apart from the environment's and its own token-cache key", () => {
  set();
  const p = fromPlatform();
  assert.equal(p.source, "platform");
  assert.deepEqual([p.clientId, p.clientSecret, p.refreshToken], ["plat-id", "plat-secret", "plat-refresh"]);
  assert.equal(p.cacheKey, "platform"); // a shelter token is cached under its shelter id and the environment's under "env": never shared
  assert.equal(fromEnv().cacheKey, "env");
  assert.notEqual(p.clientId, fromEnv().clientId);
});

test("with no platform identity it REFUSES, naming the value, and does not fall back to the environment's", () => {
  unset();
  assert.throws(() => fromPlatform(), /BACKUP_GOOGLE_OAUTH_CLIENT_ID is not configured/);
  process.env.BACKUP_GOOGLE_OAUTH_CLIENT_ID = "x";
  assert.throws(() => fromPlatform(), /BACKUP_GOOGLE_OAUTH_CLIENT_SECRET is not configured/);
});

test("with no platform folder it REFUSES rather than use a shelter's root", () => {
  unset();
  assert.throws(() => platformFolderId(), /PLATFORM_DRIVE_FOLDER_ID is not configured.*never go under a shelter's Drive root/);
  process.env.PLATFORM_DRIVE_FOLDER_ID = "  PLATFORMFOLDER123 ";
  assert.equal(platformFolderId(), "PLATFORMFOLDER123");
});

test("shelter credential decisions are unchanged: a live row is the shelter's, the fallback shelter is the environment's, any other refuses", async () => {
  set();
  assert.equal((await decideCredentials(null, true)).source, "env");
  await assert.rejects(() => decideCredentials(null, false), /has not connected a Google Drive account/);
});
