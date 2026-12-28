// Puts the built content files (scripts/build-content.mjs) in place, writing only what is missing or different.
// next.config.ts runs this at `next build` AND at `next start`. The Pi's UAT service may not write to its own
// folder (ProtectHome=read-only), so a start that rewrote files already there could not start at all (0.62.0,
// docs/decisions/2026-12-28-content-start-writes-nothing.md). A start after a build finds everything here and writes nothing.
import * as nodeFs from "node:fs";
import path from "node:path";

/** Keep this many builds' folders, the current one included. */
const KEEP = 3;

/** @returns {string[]} the files written, empty when everything was already in place */
export function writeContent(content, id, files, latest, fs = nodeFs) {
  const same = (file, text) => {
    try {
      return fs.readFileSync(file, "utf8") === text;
    } catch {
      return false;
    }
  };
  const wanted = [...Object.entries(files).map(([name, text]) => [path.join(content, id, name), text]), [path.join(content, "latest-release.json"), latest]];
  const missing = wanted.filter(([file, text]) => !same(file, text));
  if (!missing.length) return [];

  fs.mkdirSync(path.join(content, id), { recursive: true });
  for (const [file, text] of missing) fs.writeFileSync(file, text);

  const old = fs
    .readdirSync(content, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== id)
    .map((d) => ({ name: d.name, at: fs.statSync(path.join(content, d.name)).mtimeMs }))
    .sort((a, b) => b.at - a.at)
    .slice(KEEP - 1);
  for (const d of old) fs.rmSync(path.join(content, d.name), { recursive: true, force: true });
  return missing.map(([file]) => file);
}
