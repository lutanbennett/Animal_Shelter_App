// exit-ok: the await is an in-memory decrypt of a local file; no socket is opened
// Decrypt a backup made by scripts/backup.mjs, for a restore or a rehearsal.
//
//   node scripts/decrypt-backup.mjs lannacare-production-<ts>.dump.age --identity C:\path\to\key.txt
//   node scripts/decrypt-backup.mjs <file>.dump.age --identity key.txt --out restore.dump
//
// The identity file is the administrator's PRIVATE age key (the AGE-SECRET-KEY-1...
// line, as `age-keygen -o` writes it). It is read from a file, never from an
// argument or an environment variable, so it does not land in shell history or
// a process listing. Keep that file off the Pi and out of the repo; delete the
// decrypted .dump when the restore is done. The standard tool does the same:
//   age -d -i key.txt -o restore.dump <file>.dump.age

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { decryptBackup, ENCRYPTED_SUFFIX } from "./lib/backup-crypto.mjs";
import { insideRepoMessage } from "./lib/outside-repo.mjs";

const args = process.argv.slice(2);
const input = args.find((a, i) => !a.startsWith("--") && !["--identity", "--out"].includes(args[i - 1]));
const identityFile = valueOf("--identity");
// A shelter export (#offbd: <..>.sql.age and <..>-readable.zip.age) is decrypted by this script too; any .age file loses
// its .age, so it lands as .sql or .zip next to the input.
const out = valueOf("--out") ?? (input?.endsWith(ENCRYPTED_SUFFIX) || input?.endsWith(".age") ? input.slice(0, -".age".length) : `${input}.dump`);

if (!input || !identityFile) fail("Usage: node scripts/decrypt-backup.mjs <file>.dump.age --identity <private-key-file> [--out <file>]");
// The output is PLAINTEXT, so it never goes inside the repo; that includes the default, beside the input.
const refusal = insideRepoMessage("--out", out);
if (refusal) fail(`${refusal}\nGive --out <file> somewhere else.`);
if (!existsSync(input)) fail(`${input} not found.`);
if (!existsSync(identityFile)) fail(`${identityFile} not found.`);
if (existsSync(out)) fail(`${out} already exists; not overwriting it.`);

const identity = readFileSync(identityFile, "utf8").split(/\r?\n/).find((l) => l.startsWith("AGE-SECRET-KEY-"));
if (!identity) fail(`${identityFile} has no AGE-SECRET-KEY-1... line.`);

let plain;
try {
  plain = await decryptBackup(readFileSync(input), identity);
} catch (e) {
  fail(`Could not decrypt ${input}: ${e.message} (wrong key, or the file is damaged).`);
}
// What it may be: a pg_dump archive (backup.mjs), a shelter export's SQL, or a shelter export's readable zip. Until #offbd only
// the first was accepted, so the onboarding runbook's "open the export" step could never succeed.
const head = Buffer.from(plain.subarray(0, 32)).toString("latin1");
const kind = head.startsWith("PGDMP") ? "pg_dump archive" : head.startsWith("-- shelter export:") ? "shelter export (SQL)" : head.startsWith("PK\x03\x04") ? "shelter export (readable zip)" : null;
if (!kind) fail("Decrypted, but the result is neither a pg_dump archive nor a shelter export.");
writeFileSync(out, plain, { mode: 0o600 });
console.log(`Wrote ${out} (${kind}, ${(plain.length / 1024 / 1024).toFixed(2)} MB). It is PLAINTEXT: delete it when you are done with it.`);

function valueOf(flag) {
  const i = args.indexOf(flag);
  return i < 0 ? null : args[i + 1];
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
