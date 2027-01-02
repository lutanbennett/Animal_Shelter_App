// The per-stream release-notes files and their collector in cut-release.mjs (stream-flow, 2027-01-02).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseNotesFile, readPendingNotes, notesAsTsBlock, entryNoteLines, NOTES_DIR } from "./lib/release-notes-dir.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");

test("parseNotesFile accepts strings and tagged notes, refuses the rest", () => {
  assert.deepEqual(parseNotesFile('["A", {"text": "B", "cards": ["suppliers"]}]'), ["A", { text: "B", cards: ["suppliers"] }]);
  assert.throws(() => parseNotesFile("[]"), /non-empty/);
  assert.throws(() => parseNotesFile("{"), /not valid JSON/);
  assert.throws(() => parseNotesFile('[""]'), /empty/);
  assert.throws(() => parseNotesFile('[{"txt": "x"}]'), /non-empty "text"/);
  assert.throws(() => parseNotesFile('[{"text": "x", "rolez": []}]'), /unknown key/);
});

test("notesAsTsBlock renders the shape release-note-tags reads", () => {
  assert.equal(notesAsTsBlock(["A", { text: "B", admin: true }]), '"A",\n{ text: "B", admin: true },');
});

test("entryNoteLines puts the old unreleased lines first, then the files' notes, and the result is valid TS", async () => {
  const body = '  "Old-style note.",\n  { text: "Tagged old.", cards: ["suppliers"] },\n';
  const pending = [{ text: "From a.", cards: ["suppliers"] }, "From b \"quoted\"."];
  const lines = entryNoteLines(body, pending);
  const dir = mkdtempSync(join(tmpdir(), "notes-entry-"));
  try {
    const file = join(dir, "n.ts");
    writeFileSync(file, "export const notes = [\n" + lines.join("\n") + "\n];\n");
    const { notes } = await import(pathToFileURL(file).href);
    assert.deepEqual(notes, ["Old-style note.", { text: "Tagged old.", cards: ["suppliers"] }, ...pending]);
    assert.ok(lines.every((l) => l.startsWith("      ")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readPendingNotes reads every .json in file-name order", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-read-"));
  try {
    mkdirSync(join(root, NOTES_DIR), { recursive: true });
    writeFileSync(join(root, NOTES_DIR, "b.json"), '["B"]');
    writeFileSync(join(root, NOTES_DIR, "a.json"), '["A"]');
    writeFileSync(join(root, NOTES_DIR, "README.md"), "ignored");
    assert.deepEqual(readPendingNotes(root).map((f) => f.notes[0]), ["A", "B"]);
    assert.deepEqual(readPendingNotes(join(root, "nowhere")), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("cut-release refuses a malformed notes file and writes nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-bad-"));
  try {
    mkdirSync(join(root, "src", "lib"), { recursive: true });
    const before = readFileSync(join(repo, "src", "lib", "releases.ts"), "utf8");
    writeFileSync(join(root, "src", "lib", "releases.ts"), before);
    writeFileSync(join(root, "package.json"), '{ "version": "0.0.0" }\n');
    writeFileSync(join(root, "package-lock.json"), "{}\n");
    mkdirSync(join(root, NOTES_DIR), { recursive: true });
    writeFileSync(join(root, NOTES_DIR, "bad.json"), "not json");
    assert.throws(() =>
      execFileSync(process.execPath, [join(repo, "scripts", "cut-release.mjs"), "9.9.9", "2027-01-02", "minor", "--title", "T", "--since", "HEAD", "--root", root], {
        cwd: repo,
        stdio: "pipe",
      }),
    );
    assert.equal(readFileSync(join(root, "src", "lib", "releases.ts"), "utf8"), before);
    assert.ok(existsSync(join(root, NOTES_DIR, "bad.json")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
