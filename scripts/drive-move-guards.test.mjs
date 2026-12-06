import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkAccounts, checkBackupFile, checkConfirmation, checkDestination, checkEnvironment, confirmationPhrase, platformFolderWarning, platformFoldersIn,
} from "./lib/drive-move-guards.mjs";

test("environment: the env name and the database must agree", () => {
  assert.equal(checkEnvironment("production", "production", "x"), null);
  assert.equal(checkEnvironment("test", "dev", "x"), null);
  assert.match(checkEnvironment("production", "dev", "x"), /env file is wrong/);
  assert.match(checkEnvironment("uat", "production", "x"), /not "uat"/);
  assert.match(checkEnvironment("prod", "production", "x"), /must be/);
});

test("destination: no connection names the Director's Connect press and never falls back", () => {
  const e = checkDestination({}, { hasKey: true });
  assert.match(e, /nowhere to move/);
  assert.match(e, /presses Connect/);
  assert.match(e, /nothing will ever be copied into the foundation's own Drive/);
  assert.match(checkDestination({ refresh_token_enc: "x", staged: false }, { hasKey: true }), /already live/);
  assert.match(checkDestination({ refresh_token_enc: "x", staged: true }, { hasKey: false }), /DRIVE_CREDENTIALS_KEY/);
  assert.equal(checkDestination({ refresh_token_enc: "x", staged: true }, { hasKey: true }), null);
});

test("accounts: the same account twice is refused", () => {
  assert.match(checkAccounts("a@x.org", "A@x.org"), /SAME Google account/);
  assert.match(checkAccounts("", "b@x.org"), /refusing/);
  assert.equal(checkAccounts("a@x.org", "b@x.org"), null);
});

const now = new Date("2026-12-01T10:00:00Z");
const ok = { size: 100, mtime: new Date("2026-12-01T08:00:00Z") };
const age = () => "age-encryption.org/v1";
const file = "C:/b/lannacare-production-2026-12-01T0800Z.dump.age";

test("backup: a fresh, encrypted production dump passes", () => {
  assert.equal(checkBackupFile(file, now, () => ok, age), null);
});

test("backup: every other shape is refused", () => {
  assert.match(checkBackupFile(undefined, now), /needs --backup/);
  assert.match(checkBackupFile("C:/b/lannacare-test-2026-12-01T0800Z.dump.age", now, () => ok, age), /not a production backup/);
  assert.match(checkBackupFile(file, now, () => { throw new Error(); }, age), /No file/);
  assert.match(checkBackupFile(file, now, () => ({ ...ok, size: 0 }), age), /empty/);
  assert.match(checkBackupFile(file, now, () => ok, () => "PGDMP"), /not an encrypted/);
  const old = "C:/b/lannacare-production-2026-11-30T0800Z.dump.age";
  assert.match(checkBackupFile(old, now, () => ok, age), /hours old/);
  // a renamed old file: the name is fresh but the file time is not
  assert.match(checkBackupFile(file, now, () => ({ ...ok, mtime: new Date("2026-11-29T00:00:00Z") }), age), /hours old/);
  assert.match(checkBackupFile("C:/b/lannacare-production-2026-12-02T0800Z.dump.age", now, () => ok, age), /future/);
});

test("confirmation: exact phrase naming the step, the shelter and the new account", () => {
  const p = confirmationPhrase("apply", "lanna", "new@x.org");
  assert.equal(p, "COPY lanna TO new@x.org");
  assert.equal(confirmationPhrase("go-live", "lanna", "new@x.org"), "GO LIVE lanna TO new@x.org");
  assert.equal(checkConfirmation("  COPY lanna TO new@x.org ", p), null);
  assert.match(checkConfirmation("yes", p), /did not match/);
  assert.match(checkConfirmation(undefined, p), /did not match/);
});

test("platform folders in a tree about to be moved are named, with the files below them counted (#icnlf)", () => {
  const folders = [
    { id: "p", name: "Product site", path: "Root/Product site", parent: "root" },
    { id: "p2", name: "Hero", path: "Root/Product site/Hero", parent: "p" },
    { id: "r", name: "Residents", path: "Root/Residents", parent: "root" },
    { id: "deep", name: "Product site", path: "Root/Residents/Product site", parent: "r" },
  ];
  const files = [
    { id: "a", parent: "p" }, { id: "b", parent: "p2" }, { id: "c", parent: "p2" }, { id: "d", parent: "r" }, { id: "e", parent: "deep" },
  ];
  const found = platformFoldersIn("root", folders, files);
  assert.deepEqual(found, [{ path: "Root/Product site", files: 3 }]); // top of the tree only; a resident folder of the same name is not one
  assert.match(platformFolderWarning(found[0]), /PLATFORM folder, "Root\/Product site" \(3 files\)/);
  assert.deepEqual(platformFoldersIn("root", folders.slice(2), files), []);
});
