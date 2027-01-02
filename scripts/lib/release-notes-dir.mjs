// Release notes, one file per stream (stream-flow, docs/decisions/2027-01-02-stream-flow.md).
//
// A PR a user would notice adds `src/lib/release-notes/<slug>.json`: a JSON array of notes, each a
// plain string (everyone's) or an object with the same tags as ReleaseNote in src/lib/releases.ts
// (`{ "text": "…", "cards": ["suppliers"] }`, `"admin": true`, `"platform": true`). Two streams
// never touch the same file, so they never conflict, as they did on the shared `unreleased` array.
//
// Until a release is cut, these files ARE unreleased notes: deploy.mjs counts them, build-content
// shows them on /releases, check-test-plan reads them. cut-release.mjs collects them (file-name order)
// into the new release and deletes them. The old `unreleased` array still works and is collected first.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const NOTES_DIR = "src/lib/release-notes";

const TAGS = new Set(["cards", "roles", "admin", "platform"]);

/** Parse and validate one file's text; throws with the file named. */
export function parseNotesFile(text, name = "notes file") {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`${name} is not valid JSON (${e.message})`);
  }
  if (!Array.isArray(data) || data.length === 0) throw new Error(`${name} must be a non-empty JSON array of notes`);
  data.forEach((n, i) => {
    if (typeof n === "string") {
      if (!n.trim()) throw new Error(`${name} note ${i + 1} is empty`);
      return;
    }
    if (!n || typeof n !== "object" || typeof n.text !== "string" || !n.text.trim()) {
      throw new Error(`${name} note ${i + 1} must be a string or an object with a non-empty "text"`);
    }
    for (const k of Object.keys(n)) if (k !== "text" && !TAGS.has(k)) throw new Error(`${name} note ${i + 1} has an unknown key "${k}"`);
  });
  return data;
}

const isNotesFile = (f) => f.endsWith(".json");

/** [{ file, notes }] for every pending file in `root`, in file-name order. */
export function readPendingNotes(root = ".") {
  const dir = join(root, NOTES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(isNotesFile)
    .sort()
    .map((f) => ({ file: `${NOTES_DIR}/${f}`, notes: parseNotesFile(readFileSync(join(dir, f), "utf8"), `${NOTES_DIR}/${f}`) }));
}

/** The same, at a git revision (for check-test-plan's base side). `git` runs git and returns stdout. */
export function pendingNotesAt(git, rev) {
  let names;
  try {
    names = git(["ls-tree", "--name-only", `${rev}:${NOTES_DIR}`]).split("\n").filter(isNotesFile).sort();
  } catch {
    return []; // No such folder at that revision.
  }
  return names.map((f) => {
    const file = `${NOTES_DIR}/${f}`;
    try {
      return { file, notes: parseNotesFile(git(["show", `${rev}:${file}`]), file) };
    } catch {
      return { file, notes: [] };
    }
  });
}

export const noteText = (n) => (typeof n === "string" ? n : n.text);

/** Render notes as the TS-literal shape release-note-tags.mjs reads (`{ text: "…", cards: [...] }`). */
export function notesAsTsBlock(notes) {
  return notes
    .map((n) => {
      if (typeof n === "string") return JSON.stringify(n) + ",";
      const rest = Object.entries(n)
        .filter(([k]) => k !== "text")
        .map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
      return `{ text: ${JSON.stringify(n.text)}${rest.length ? ", " + rest.join(", ") : ""} },`;
    })
    .join("\n");
}

/**
 * The notes of a new release entry, as source lines at 6 spaces: the old `unreleased` body (its own
 * text, re-indented, inner structure kept), then every pending note. cut-release.mjs writes these.
 */
export function entryNoteLines(unreleasedBody, pendingNotes) {
  const lines = unreleasedBody.split(/\r?\n/);
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  const out = lines.map((l) => (l.trim() ? "      " + l.slice(cut) : l));
  const block = notesAsTsBlock(pendingNotes);
  if (block) out.push(...block.split("\n").map((l) => "      " + l));
  return out;
}
