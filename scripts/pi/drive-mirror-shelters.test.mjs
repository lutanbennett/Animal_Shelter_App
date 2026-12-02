import { test } from "node:test";
import assert from "node:assert/strict";
import { planIdentities, safeBase } from "./drive-mirror-shelters.mjs";

const ENV = { GOOGLE_OAUTH_CLIENT_ID: "envid", GOOGLE_OAUTH_CLIENT_SECRET: "envsec", GOOGLE_OAUTH_REFRESH_TOKEN: "envref", GOOGLE_DRIVE_ROOT_FOLDER_ID: "envroot" };
const decrypt = async (v) => {
  if (v === "bad") throw new Error("could not be decrypted");
  return "plain:" + v;
};
const row = (shelter_id, extra = {}) => ({ shelter_id, oauth_client_id: "cid", oauth_client_secret_enc: "sec", refresh_token_enc: "ref", staged: false, ...extra });
const plan = (shelters, rows, env = ENV) => planIdentities({ shelters, rows, env, decrypt });
const one = async (...a) => (await plan(...a))[0];

test("the fallback shelter with no row walks the environment's account and root", async () => {
  assert.deepEqual(await one([{ id: "1", key: "lanna", uses_environment_google: true, drive_root_folder_id: null }], []), {
    base: "lanna", result: "walk", creds: { id: "envid", secret: "envsec", refresh: "envref" }, root: "envroot",
  });
});

test("a staged row on the fallback shelter is not its account yet", async () => {
  const it = await one([{ id: "1", key: "lanna", uses_environment_google: true, drive_root_folder_id: null }], [row("1", { staged: true })]);
  assert.equal(it.creds.id, "envid");
});

test("a second shelter with a live row walks its own decrypted account into its own folder", async () => {
  const all = await plan([{ id: "1", key: "lanna", uses_environment_google: true, drive_root_folder_id: null }, { id: "2", key: "test-shelter-2", drive_root_folder_id: "root2" }], [row("2")]);
  assert.deepEqual(all.map((x) => [x.base, x.result]), [["lanna", "walk"], ["test-shelter-2", "walk"]]);
  assert.deepEqual(all[1].creds, { id: "cid", secret: "plain:sec", refresh: "plain:ref" });
  assert.equal(all[1].root, "root2");
});

test("a shelter with no Drive is listed as not-connected, never given the fallback's account", async () => {
  const it = await one([{ id: "2", key: "other", drive_root_folder_id: null }], []);
  assert.equal(it.result, "not-connected");
  assert.equal(it.creds, undefined);
});

test("a connected shelter that cannot be copied is NAMED as failed", async () => {
  const s = [{ id: "2", key: "other", drive_root_folder_id: "r" }];
  assert.match((await one(s, [row("2", { refresh_token_enc: "bad" })])).detail, /could not be read/);
  assert.match((await one(s, [row("2", { refresh_token_enc: null })])).detail, /incomplete/);
  assert.match((await one([{ ...s[0], drive_root_folder_id: null }], [row("2")])).detail, /no Drive folder/);
  assert.equal((await one([{ id: "1", key: "lanna", uses_environment_google: true }], [], {})).result, "failed");
});

test("a key that is not a safe folder name is failed, never written outside a shelter folder", async () => {
  for (const k of ["_platform", "../x", "a/b", "", null]) assert.equal(safeBase(k), false);
  assert.equal((await one([{ id: "9", key: "_mirror" }], [row("9")])).result, "failed");
});

test("the platform folder is walked only with its full identity, and named when half-set", async () => {
  const P = { PLATFORM_DRIVE_FOLDER_ID: "p", BACKUP_GOOGLE_OAUTH_CLIENT_ID: "b", BACKUP_GOOGLE_OAUTH_CLIENT_SECRET: "bs", BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN: "br" };
  assert.equal((await plan([], [], { ...ENV, ...P })).at(-1).result, "walk");
  assert.equal((await plan([], [], { ...ENV, PLATFORM_DRIVE_FOLDER_ID: "p" })).at(-1).result, "failed");
  assert.equal((await plan([], [], ENV)).length, 0);
});
