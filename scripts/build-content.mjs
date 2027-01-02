// Writes the dictionaries, the manual and the release notes as data under .content/<id>/, for the
// built app to read (src/lib/content/), so their text does not count against the
// Worker's size limit (#cfsiz t5). next.config.ts runs it and puts the printed id
// into the build, so a running server keeps reading the files it was built with.
// Run with: node --import ./scripts/test-support/register.mjs scripts/build-content.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { writeContent } from "./lib/write-content.mjs";
import { readPendingNotes } from "./lib/release-notes-dir.mjs";

const root = path.resolve(import.meta.dirname, "..");
const { default: manual } = await import("../src/lib/manual/en.ts");
const { releases, unreleased, latestRelease } = await import("../src/lib/releases.ts");

const { compileDictionary } = await import("./lib/dictionary-data.mjs");
const dictionaries = {};
for (const locale of ["en", "th", "lo"]) {
  const { default: words } = await import(`../src/lib/i18n/dictionaries/${locale}.ts`);
  dictionaries[`${locale}.json`] = JSON.stringify(compileDictionary(words));
}

// The parts of each language that one page is sent on its own (#pgown t6, src/lib/i18n/page-words.ts). A fixed
// path, outside .content/, because the browser build imports these files by name.
const { PAGE_WORDS } = await import("../src/lib/i18n/page-words.ts");
const slices = {};
for (const [page, sections] of Object.entries(PAGE_WORDS)) {
  for (const locale of ["en", "th", "lo"]) {
    const words = JSON.parse(dictionaries[`${locale}.json`]);
    slices[`${page.slice(1)}.${locale}.json`] = JSON.stringify(Object.fromEntries(sections.map((s) => [s, words[s]])));
  }
}
const sliceDir = path.join(root, ".page-words");
for (const [name, text] of Object.entries(slices)) {
  const file = path.join(sliceDir, name);
  // Only when different: a server starting may not be able to write its own folder.
  if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
  mkdirSync(sliceDir, { recursive: true });
  writeFileSync(file, text);
}

const { icons } = await import("lucide-react");
const manualData = {
  ...manual,
  filter: undefined,
  sections: manual.sections.map((s) => {
    const icon = s.icon.displayName;
    if (!icons[icon]) throw new Error(`build-content: section ${s.id} has an icon with no lucide name`);
    return { ...s, icon };
  }),
};

const files = {
  ...dictionaries,
  "manual-en.json": JSON.stringify(manualData),
  // Pending per-stream notes (src/lib/release-notes/*.json) show as unreleased beside the old array.
  "releases.json": JSON.stringify({ releases, unreleased: [...unreleased, ...readPendingNotes(root).flatMap((p) => p.notes)] }),
};
const id = createHash("sha256").update(Object.values(files).join("\n")).digest("hex").slice(0, 12);
// Writes only what is missing: this also runs when the server starts, where the folder may be read-only.
writeContent(path.join(root, ".content"), id, files, JSON.stringify({ version: latestRelease.version }));

process.stdout.write(id);
