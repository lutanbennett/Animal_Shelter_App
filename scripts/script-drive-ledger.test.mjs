// A script that adds or removes a Drive file must keep the storage ledger (#stkjb t5). Runs with `npm test`, so in CI.
// What it sees: source text. A script that uploads must call .record( or ledgerUpsertSql(, one that trashes or deletes
// must call .forget(, unless it is listed below with why. A script that goes through driveOn() needs neither: driveOn
// keeps the ledger itself, and refuses an account without one. It cannot see a Drive call written in some new shape.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { driveOn } from "./lib/shelter-drive.mjs";
import { ledgerUpsertSql } from "./lib/storage-ledger.mjs";

// Keyed by path from the repo root.
const EXEMPT = {
  "scripts/platform-content-to-platform-folder.mjs": "uploads into the platform's own folder, which is no shelter's storage (the app records none of it either)",
  "scripts/drive-move-existing.mjs": "only bins folders it has just seen to be empty; the ledger holds files, not folders",
  "scripts/read-slips.mjs": "deletes its own temporary OCR documents, which were never recorded",
  "scripts/drive-sharing.mjs": "its DELETE removes sharing permissions, never a file",
  "scripts/drive-copy-tree.mjs": "one-off cutover copy into a new tree that no database points at yet; backfill-file-sizes.mjs counts it once one does",
  "scripts/drive-partition-tree.mjs": "one-off cutover split of the shared tree (#rqv5c); same as drive-copy-tree.mjs",
};

const ADDS = /uploadType=|\/upload\/drive\/|\/copy[?`"']/;
const REMOVES = /trashed:\s*true|method:\s*["']DELETE["']/;
const RECORDS = /\.record\(|ledgerUpsertSql\(/;
const FORGETS = /\.forget\(/;

/** The reasons one script's source breaks the rule. */
export function ledgerFaults(source) {
  const code = source.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
  if (!/googleapis\.com\/(upload\/)?drive/.test(code)) return [];
  const faults = [];
  if (ADDS.test(code) && !RECORDS.test(code)) faults.push("adds Drive files without recording them");
  if (REMOVES.test(code) && !FORGETS.test(code)) faults.push("removes Drive files without forgetting them");
  return faults;
}

const ROOT = new URL("../", import.meta.url);

function scripts(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? scripts(new URL(`${e.name}/`, dir)) : e.name.endsWith(".mjs") && !e.name.endsWith(".test.mjs") ? [new URL(e.name, dir)] : [],
  );
}

test("every script that adds or removes a Drive file keeps the storage ledger", () => {
  const bad = [];
  for (const file of [...scripts(new URL("./", import.meta.url)), ...scripts(new URL("../worker/", import.meta.url))]) {
    const name = file.pathname.slice(ROOT.pathname.length);
    const faults = ledgerFaults(readFileSync(file, "utf8"));
    if (faults.length && !EXEMPT[name]) bad.push(`${name}: ${faults.join(", ")} (use driveOn() or scripts/lib/storage-ledger.mjs)`);
    if (!faults.length && EXEMPT[name]) bad.push(`${name}: on the exempt list but no longer needs to be`);
  }
  assert.deepEqual(bad, []);
});

test("the rule catches a script that uploads or trashes on its own", () => {
  const api = 'const API = "https://www.googleapis.com/drive/v3";\n';
  assert.equal(ledgerFaults(`${api}fetch(\`\${API}/files?uploadType=resumable\`)`).length, 1);
  assert.equal(ledgerFaults(`${api}fetch(u, { body: JSON.stringify({ trashed: true }) })`).length, 1);
  assert.equal(ledgerFaults(`${api}fetch(u, { body: JSON.stringify({ trashed: true }) }); await ledger.forget(id)`).length, 0);
});

const quiet = async () => ({ ok: true, status: 200, json: async () => ({ access_token: "t", id: "new" }) });

test("upload records the size and trash forgets the file", async () => {
  const seen = [];
  const ledger = { record: async (id, size) => seen.push(["record", id, size]), forget: async (id) => seen.push(["forget", id]) };
  const drive = driveOn({ ledger }, quiet);
  await drive.upload({ parent: "p", name: "a", mime: "text/plain", bytes: Buffer.from("abc") });
  await drive.trash("new");
  assert.deepEqual(seen, [["record", "new", 3], ["forget", "new"]]);
});

test("an account with no ledger can neither upload nor trash, and Drive is not called", async () => {
  const drive = driveOn({}, async () => assert.fail("Drive was called"));
  await assert.rejects(drive.upload({ parent: "p", name: "a", mime: "text/plain", bytes: Buffer.from("a") }), /no storage ledger/);
  await assert.rejects(drive.trash("x"), /no storage ledger/);
});

test("the recording statement names the shelter, and is empty for nothing", () => {
  assert.match(ledgerUpsertSql("s1", [{ id: "a", size: 5 }]), /\('a', 's1', 5\)/);
  assert.equal(ledgerUpsertSql("s1", []), "");
  assert.throws(() => ledgerUpsertSql(null, [{ id: "a", size: 5 }]), /shelter/);
});
