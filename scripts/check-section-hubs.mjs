// Section hubs name every page of their section. Read-only, no server, no database.
//
//   node scripts/check-section-hubs.mjs
//
// Why: Admin holds no cards (CLAUDE.md, settled), so Admin's home draws no card tiles, and its only way to a page is the sidebar's
// Operations / Management / Settings links, which open hub pages whose tiles come from each registry entry's `tiles` (since #nvsix t1,
// 2026-12-22; they were literal href entries typed by hand in each hub page). A page built
// with a card and a registry entry but no hub tile works for the card holder and is invisible to Admin, and nothing failed
// (#fc7te, 2026-11-14: nine pages). check-menu-coverage.mjs asks what ONE CARD reaches and skips Admin, so this is the Admin question.
// Every registry route whose section is operations, management or settings (src/lib/permissions/routes.ts, sectionOf) must have
// a `tiles` spec for that section on its own entry, unless it is dynamic ([param]) or listed in ACCEPTED below with a reason.
import { readFileSync } from "node:fs";
import { exitWith } from "./lib/exit.mjs";

// path -> why it is not a hub tile. A reason is required.
const ACCEPTED = {
  "/admin/immunization-types": "gathered onto Medical settings (/admin/medical-settings), which is the tile; this page links to it (#mrhub t6)",
  "/admin/procedure-types": "gathered onto Medical settings (/admin/medical-settings), which is the tile; this page links to it (#mrhub t6)",
  "/admin/blood-test-types": "gathered onto Medical settings (/admin/medical-settings), which is the tile; this page links to it (#mrhub t6)",
  "/admin/setup": "Admin only (#stadm); reached by the Set up your shelter link on the Settings landing, drawn for Admin, which holds no cards",
  "/admin/setup/import/zones": "reached from Set up your shelter (a link on its zones step), not a Settings tile (#bulku)",
  "/admin/setup/import/enclosures": "reached from Set up your shelter (a link on its enclosures step), not a Settings tile (#bulku)",
  "/admin/setup/import/residents": "the residents step of Set up your shelter links here; not a Settings tile (#bulku)",
  "/admin/setup/import/contacts": "the contacts step of Set up your shelter links here; not a Settings tile (#bulku)",
  "/admin/setup/import/placements": "the placements step of Set up your shelter links here; not a Settings tile (#bulku)",
  "/uploads/waiting": "reached from What is waiting (its Uploaded documents not yet filed line), which is its way in; no menu entry (#rvhub t5)",
  "/management/suppliers/remembered-names": "reached from the Remembered names button on Suppliers; no hub tile (#lrnnm t5)",
  "/management/clinics/new": "reached from the Add button on its list (/management/clinics); no hub tile (#fmspl t5)",
  "/admin/immunization-types/new": "reached from the Add button on its list (/admin/immunization-types); no hub tile (#fmspl t5)",
  "/admin/procedure-types/new": "reached from the Add button on its list (/admin/procedure-types); no hub tile (#fmspl t5)",
  "/admin/blood-test-types/new": "reached from the Add button on its list (/admin/blood-test-types); no hub tile (#fmspl t5)",
  "/admin/medications/new": "reached from the Add button on its list (/admin/medications); no hub tile (#fmspl t5)",
  "/admin/units/new": "reached from the Add button on its list (/admin/units); no hub tile (#fmspl t5)",
};
const read = (f) => readFileSync(f, "utf8").split("\r\n").join("\n");
const text = read("src/lib/permissions/routes.ts");
const start = text.indexOf("export const ROUTES");
const end = text.indexOf("\n];", start);
const body = text.slice(start, end);
const blocks = body.split(/\n  \{\n/).slice(1);
const sectionOf = (path, explicit) => explicit ?? (path.startsWith("/operations/") ? "operations" : path.startsWith("/management/") ? "management" : path.startsWith("/admin/") ? "settings" : undefined);
const missing = [];
let n = 0;
for (const b of blocks) {
  const path = /\n    path: "([^"]+)"/.exec("\n" + b)?.[1];
  if (!path || path.includes("[")) continue;
  const sec = sectionOf(path, /\n    section: "(\w+)"/.exec("\n" + b)?.[1]);
  if (!sec) continue;
  n++;
  if (!b.includes(`{ section: "${sec}"`) && !ACCEPTED[path]) missing.push(`${path}  (${sec})`);
}
console.log(`${n} registry routes carry a section; ${missing.length} not named by their hub page.`);
for (const m of missing) console.log("  NOT IN HUB  " + m);
console.log(missing.length ? "\nAdd a tile gated by canOpen(perms, routeFor(path)), or accept it in ACCEPTED with a reason." : "Every sectioned route is reachable from its hub.");
await exitWith(missing.length ? 1 : 0);
