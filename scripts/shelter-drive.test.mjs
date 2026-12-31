import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { driveOn, shelterDriveAccount, shelterDriveByKey } from "./lib/shelter-drive.mjs";

const env = { GOOGLE_OAUTH_CLIENT_ID: "env-id", GOOGLE_OAUTH_CLIENT_SECRET: "env-secret", GOOGLE_OAUTH_REFRESH_TOKEN: "env-token", GOOGLE_DRIVE_ROOT_FOLDER_ID: "env-root" };
const row = (r) => async () => [{ id: "s1", drive_root_folder_id: null, uses_environment_google: false, shelter_id: null, ...r }];

test("a shelter with its own account never falls back to the environment's", async () => {
  await assert.rejects(shelterDriveAccount({ env, shelterId: "s1", query: row({ shelter_id: "s1", oauth_client_id: "own", drive_root_folder_id: "own-root" }) }), /DRIVE_CREDENTIALS_KEY/);
});
test("a shelter with no account, not marked as using the environment's, is refused", async () => {
  await assert.rejects(shelterDriveAccount({ env, shelterId: "s1", query: row({}) }), /not connected/);
});
test("only a shelter marked as using the environment's account gets it", async () => {
  const a = await shelterDriveAccount({ env, shelterId: "s1", query: row({ uses_environment_google: true }) });
  assert.equal(a.refreshToken, "env-token");
  assert.equal(a.root, "env-root");
});
test("uploads on the account it was given", async () => {
  const seen = [];
  const drive = driveOn({ clientId: "c", clientSecret: "s", refreshToken: "own-token", ledger: { record: async () => {}, forget: async () => {} } }, async (url, init) => {
    seen.push([String(url), init]);
    return { ok: true, json: async () => (String(url).includes("oauth2") ? { access_token: "T" } : { id: "new" }) };
  });
  assert.equal(await drive.upload({ parent: "p", name: "a.pdf", mime: "application/pdf", bytes: Buffer.from("x") }), "new");
  assert.equal(seen[0][1].body.get("refresh_token"), "own-token");
  assert.equal(seen[1][1].headers.Authorization, "Bearer T");
});
test("neither loader files a resident's document with the environment's account", () => {
  assert.doesNotMatch(readFileSync(new URL("lib/visit-docs-drive.mjs", import.meta.url), "utf8"), /GOOGLE_OAUTH_|GOOGLE_DRIVE_ROOT/);
  assert.match(readFileSync(new URL("upload-blood-work.mjs", import.meta.url), "utf8"), /await driveUpload\(/);
});
test("a shelter named by key gets its own stored folder, not the environment's setting (#drtre t3)", async () => {
  const query = async () => [{ id: "s1", drive_root_folder_id: "own-root", uses_environment_google: true, shelter_id: null }];
  assert.equal((await shelterDriveByKey({ env, query, key: "lanna" })).root, "own-root");
  await assert.rejects(shelterDriveByKey({ env, query: async () => [], key: "nosuch" }), /No shelter keyed/);
});
