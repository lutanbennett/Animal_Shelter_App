#!/usr/bin/env node
// Photo standard, rule 1 (docs/design/photo-standard.md; #phstd t9): a page that reads photo rows with the signed-in client
// checks access ONCE for them (noteShownFiles in src/lib/photos/check-once.ts, or rememberPageFiles), so its pictures are not
// asked about one at a time. Static: reads the source, no server, no database.
//
// What counts as "draws private photos": a page.tsx or a resident-hub section under src/app whose own code selects a
// drive_file_id column. Server actions are not scanned: most select a file id to change it, not to draw it, so a loader action
// (viewer-photos.ts, the blood-test detail) opts in by calling noteShownFiles itself. A page whose rows come through a helper
// (projects/[id] via loadProjectPhotos) is not seen either; both limits are in the decision file. Files that read through the service role are left out (the note must never come from
// those rows). A file that qualifies and does not check once must be in NOT_YET below, with its reason; an entry that no longer
// qualifies or now checks once fails too, so the list only shrinks. Adding a page to NOT_YET is a decision: say why in the PR.
//
//   node scripts/check-photo-standard.mjs            exits 1 on any new page without the standard or any stale entry
//   node scripts/check-photo-standard.mjs --list     prints every qualifying file and its state
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();

/**
 * Pages that draw photos and do not check once yet, each with its reason. Public pages are here for good: a public photo must
 * not be noted (a noted file is served uncached). The rest are debt for later #phstd work, not exemptions.
 */
export const NOT_YET = {
  // Public website: its photos are public and served cached; noting them would undo that.
  "src/app/adopt/[id]/page.tsx": "public page",
  "src/app/adopt/journey/[id]/page.tsx": "public page",
  "src/app/adopt/page.tsx": "public page",
  "src/app/page.tsx": "public page",
  // Not yet, #phstd later work: website editors, whose photos are mostly public (noteShownFiles would filter them, one ask each).
  "src/app/admin/origins/[id]/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/admin/shop/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/admin/website/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/management/campaigns/[id]/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/management/campaigns/[id]/preview/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/management/merch-shop/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/management/shelter-friends/page.tsx": "not yet: website editor, photos mostly public",
  "src/app/platform/content/page.tsx": "not yet: website editor, photos mostly public",
  // Not yet, #phstd later work: paper pages (bills, receipts, IDs), opened one at a time from a link rather than drawn as a grid.
  "src/app/bills/owed/page.tsx": "not yet: paper pages opened by link",
  "src/app/bills/page.tsx": "not yet: paper pages opened by link",
  "src/app/deliveries/new/page.tsx": "not yet: paper pages opened by link",
  "src/app/deliveries/page.tsx": "not yet: paper pages opened by link",
  "src/app/management/donations/page.tsx": "not yet: paper pages opened by link",
  "src/app/management/foundation-papers/board-ids/page.tsx": "not yet: paper pages opened by link",
  "src/app/management/foundation-papers/page.tsx": "not yet: paper pages opened by link",
};

const SOURCE = /\.(ts|tsx)$/;
const SELECTS_FILE = /\.select\(\s*(["'`])[^"'`]*drive_file_id/;
const SERVICE = /createServiceClient|createServiceRoleClient|serviceClient\(|SUPABASE_SERVICE_ROLE/;
const CHECKS_ONCE = /\bnoteShownFiles\(|\brememberPageFiles\(/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (SOURCE.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

export function classify(rel, text) {
  const kind =
    /(^|\/)page\.tsx$/.test(rel) ? "page" : /\/sections\/[^/]+\.tsx$/.test(rel) ? "section" : null;
  if (!kind || !rel.startsWith("src/app/")) return null;
  if (!SELECTS_FILE.test(text) || SERVICE.test(text)) return null;
  return { kind, checksOnce: CHECKS_ONCE.test(text) };
}

export function findProblems(files) {
  const problems = [];
  const seen = new Set();
  for (const [rel, text] of files) {
    const c = classify(rel, text);
    if (!c) continue;
    seen.add(rel);
    if (c.checksOnce && NOT_YET[rel]) problems.push(`${rel}: now checks once; take it out of NOT_YET`);
    if (!c.checksOnce && !NOT_YET[rel]) problems.push(`${rel}: reads photo rows (drive_file_id) but does not check once: call noteShownFiles() (src/lib/photos/check-once.ts)`);
  }
  for (const rel of Object.keys(NOT_YET)) if (!seen.has(rel)) problems.push(`${rel}: in NOT_YET but no longer reads photo rows here; take it out`);
  return problems;
}

if (process.argv[1]?.replaceAll(sep, "/").endsWith("scripts/check-photo-standard.mjs")) {
  const files = walk(join(ROOT, "src/app")).map((p) => [relative(ROOT, p).split(sep).join("/"), readFileSync(p, "utf8")]);
  if (process.argv.includes("--list")) {
    for (const [rel, text] of files) {
      const c = classify(rel, text);
      if (c) console.log(`${c.checksOnce ? "once   " : NOT_YET[rel] ? "not-yet" : "MISSING"} ${c.kind.padEnd(7)} ${rel}`);
    }
  }
  const problems = findProblems(files);
  if (problems.length) {
    console.log(`Photo standard (check once): NOT CLEAN, ${problems.length} problem(s)`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exitCode = 1;
  } else {
    const n = files.filter(([r, t]) => classify(r, t)?.checksOnce).length;
    console.log(`Photo standard (check once): clean. ${n} file(s) check once; ${Object.keys(NOT_YET).length} listed as not yet.`);
  }
}
