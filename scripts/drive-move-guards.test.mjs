import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  checkAccounts, checkBackupFile, checkConfirmation, checkDestination, checkEnvironment, confirmationPhrase, platformFolderWarning, platformFoldersIn,
  dumpSkipLines, isDatabaseDump, walkTree,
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

test("a database dump is known by its name, encrypted or not, renamed twin included (#mvdmp)", () => {
  for (const n of ["lannacare-production-2026-11-05T1317Z.dump.age", "lannacare-test-2026-09-01T0300Z.dump", "Copy of backup.DUMP.age", "x.dump (1).age"])
    assert.equal(isDatabaseDump(n), true, n);
  for (const n of ["683ca5ad.File.091544.jpg", "Photo.dumpling.jpg", "dump.pdf", "consent.age"]) assert.equal(isDatabaseDump(n), false, n);
});

test("the walk never puts a dump among the files to copy, and says what it left (#mvdmp)", async () => {
  const folder = "application/vnd.google-apps.folder";
  const tree = {
    root: [{ id: "adm", name: "Admin", mimeType: folder }, { id: "p", name: "photo.jpg", mimeType: "image/jpeg", size: "5" }],
    adm: [{ id: "bk", name: "Backups", mimeType: folder }],
    bk: [{ id: "d", name: "lannacare-production-2026-11-05T1317Z.dump.age", mimeType: "application/octet-stream", size: "900" }],
  };
  const r = await walkTree(async (id) => tree[id] ?? [], "root", "Production");
  assert.deepEqual(r.files.map((f) => f.id), ["p"]);
  assert.deepEqual(r.dumps, [{ id: "d", path: "Production/Admin/Backups/lannacare-production-2026-11-05T1317Z.dump.age" }]);
  assert.match(dumpSkipLines(r.dumps).join("\n"), /SKIPPED 1 database dump: NOT copied[\s\S]*Admin\/Backups\/lannacare-production/);
  assert.deepEqual(dumpSkipLines([]), []);
});

test("both move scripts copy only what the shared walk returns, and print what it skipped (#mvdmp)", () => {
  for (const s of ["drive-move-to-platform-account.mjs", "drive-move-to-shelter-account.mjs"]) {
    const src = readFileSync(new URL(s, import.meta.url), "utf8");
    assert.match(src, /await walkTree\(children,/, `${s} must list through walkTree`);
    assert.match(src, /dumpSkipLines\(dumps\)/, `${s} must say what it skipped`);
    assert.doesNotMatch(src, /files\.push\(|dumps\.(map|forEach)|of dumps\b/, `${s} must not build or copy its own file list`);
    assert.equal(src.match(/\?alt=media/g)?.length, 1, `${s}: a second download path would go round the walk`);
  }
});
