// Writes the dictionaries, the manual and the release notes as data under .content/<id>/, for the
// built app to read (src/lib/content/), so their text does not count against the
// Worker's size limit (#cfsiz t5). next.config.ts runs it and puts the printed id
// into the build, so a running server keeps reading the files it was built with.
// Run with: node --import ./scripts/test-support/register.mjs scripts/build-content.mjs
import { createHash } from "node:crypto";
import path from "node:path";
import { writeContent } from "./lib/write-content.mjs";

const root = path.resolve(import.meta.dirname, "..");
const { default: manual } = await import("../src/lib/manual/en.ts");
const { releases, unreleased, latestRelease } = await import("../src/lib/releases.ts");

const { compileDictionary } = await import("./lib/dictionary-data.mjs");
const dictionaries = {};
for (const locale of ["en", "th", "lo"]) {
  const { default: words } = await import(`../src/lib/i18n/dictionaries/${locale}.ts`);
  dictionaries[`${locale}.json`] = JSON.stringify(compileDictionary(words));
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
  "releases.json": JSON.stringify({ releases, unreleased }),
};
const id = createHash("sha256").update(Object.values(files).join("\n")).digest("hex").slice(0, 12);
// Writes only what is missing: this also runs when the server starts, where the folder may be read-only.
writeContent(path.join(root, ".content"), id, files, JSON.stringify({ version: latestRelease.version }));

process.stdout.write(id);
