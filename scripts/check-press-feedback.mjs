#!/usr/bin/env node
// Every press shows feedback (#prsfb t3). Runs in `npm run lint`, so in gates.mjs and CI. Blocking: it is a text match,
// so it does not flake, and an advisory line in a lint log is read by nobody.
//
// The shared Link shows the pressed state by itself (next/link outside it is already refused by eslint). This finds the
// two ways round it:
//   1. a move made by code: router.push / router.replace (or location.assign and friends). A press uses
//      usePressNav().go instead. A move that is not a press goes in ALLOWED_MOVES with a reason.
//   2. a plain <a> to a page of this app. Use @/components/Link. An <a> to a route handler (a download, an export) is
//      not a page and passes; so does one with `download`.
// It deliberately does not try to tell a press handler from a save by reading the code: every call is listed or fails.
// Each list entry carries a COUNT, so a second call added to a listed file still fails, and a removed one is tidied.
// Not covered: a <form method="get"> (a native submit).

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SAVE = "moves on after a save has answered; the form's own button shows the wait";

/** file -> [number of router.push / router.replace calls, why they are not a press with no feedback] */
export const ALLOWED_MOVES = {
  "src/app/UploadCentreSheet.tsx": [1, SAVE],
  "src/app/admin/diets/AddButtons.tsx": [2, SAVE],
  "src/app/admin/diets/IngredientDetail.tsx": [1, SAVE],
  "src/app/admin/diets/RecipeDetail.tsx": [1, SAVE],
  "src/app/admin/website/PageCards.tsx": [1, "forwards an old #page link on arrival; nothing is pressed"],
  "src/app/admin/who-does-what/CardControls.tsx": [1, SAVE],
  "src/app/admin/who-does-what/CreateRoleForm.tsx": [1, SAVE],
  "src/app/blood-tests/new/BloodTestForm.tsx": [2, SAVE],
  "src/app/login/SignOutButton.tsx": [1, "moves on after sign-out has answered"],
  "src/app/maintenance/MaintenanceForm.tsx": [2, SAVE],
  "src/app/management/campaigns/AppealControls.tsx": [1, SAVE],
  "src/app/management/campaigns/AppealForm.tsx": [1, SAVE],
  "src/app/management/contacts/CreateContactForm.tsx": [1, SAVE],
  "src/app/management/donations/[id]/ReceiptActions.tsx": [1, SAVE],
  "src/app/management/donations/donors/DonorForm.tsx": [1, SAVE],
  "src/app/management/donations/new/DonationForm.tsx": [1, SAVE],
  "src/app/management/events/EventForm.tsx": [1, SAVE],
  "src/app/management/shelter-friends/ShelterFriendCard.tsx": [1, SAVE],
  "src/app/management/sterilisation-drives/DriveForm.tsx": [2, SAVE],
  "src/app/management/suppliers/CreateSupplierForm.tsx": [1, SAVE],
  "src/app/medical/ScanCardButton.tsx": [1, "a card held to the phone, not a press on the screen"],
  "src/app/medical/triage/[id]/TriageForm.tsx": [1, SAVE],
  "src/app/memes/MemeForm.tsx": [2, SAVE],
  "src/app/memes/make/MemeMaker.tsx": [1, SAVE],
  "src/app/outreach/OutingForm.tsx": [2, SAVE],
  "src/app/outreach/[id]/edit/OutingPhotos.tsx": [1, SAVE],
  "src/app/procedures/new/ProcedureForm.tsx": [2, SAVE],
  "src/app/projects/FolderGrid.tsx": [1, SAVE],
  "src/app/projects/[id]/FolderView.tsx": [1, SAVE],
  "src/app/reels/ReelForm.tsx": [3, SAVE],
  "src/app/residents/[id]/adoption-updates/AdoptionUpdateForm.tsx": [1, SAVE],
  "src/components/assistant/AssistantConversation.tsx": [2, "answers a typed sentence; the reply says it is opening the page"],
  "src/components/usePressNav.ts": [2, "the shared way itself"],
};

const FULL_LOAD = "platform console and product pages: full page loads, not yet converted to the shared Link";

/** file -> [number of plain <a> to an app page, why] */
export const ALLOWED_ANCHORS = {
  "src/app/adopt/PublicHeader.tsx": [1, FULL_LOAD],
  "src/app/platform/about/page.tsx": [2, FULL_LOAD],
  "src/app/platform/content/faq/page.tsx": [1, FULL_LOAD],
  "src/app/platform/content/page.tsx": [3, FULL_LOAD],
  "src/app/platform/content/spending/page.tsx": [1, FULL_LOAD],
  "src/app/platform/faq/page.tsx": [1, FULL_LOAD],
  "src/app/platform/features/[slug]/page.tsx": [1, FULL_LOAD],
  "src/app/platform/layout.tsx": [2, FULL_LOAD],
  "src/app/platform/page.tsx": [4, FULL_LOAD],
  "src/app/platform/status/page.tsx": [1, FULL_LOAD],
  "src/app/platform/uat-refresh/page.tsx": [1, FULL_LOAD],
};

/** Comments blanked (newlines kept), so a mention in prose is not a call. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\/|(?<![:\\"'`])\/\/.*$/gm, (m) => m.replace(/[^\n]/g, " "));
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const MOVE =
  /\brouter\??\.(?:push|replace)\b|\{[^}\n]*\b(?:push|replace)\b[^}\n]*\}\s*=\s*useRouter\(|\bwindow\.location\.(?:assign|replace)\s*\(|\bwindow\.location(?:\.href)?\s*=(?!=)/g;

export function findMoves(text) {
  const src = code(text);
  return [...src.matchAll(MOVE)].map((m) => lineOf(src, m.index));
}

/** `routes` are page routes as segment lists; a [dynamic] segment matches anything. */
export function isPage(href, routes) {
  const parts = href.split(/[?#]/)[0].split("/").filter(Boolean);
  return routes.some((r) => r.length === parts.length && r.every((s, i) => s.startsWith("[") || s === parts[i]));
}

export function findAnchors(text, routes, handlers = []) {
  const src = code(text);
  const lines = [];
  // The opening tag: braces may hold a `>` (an arrow function), so step over them.
  for (const m of src.matchAll(/<a\s(?:\{(?:[^{}]|\{[^{}]*\})*\}|[^>{])*>/g)) {
    const tag = m[0];
    if (/\sdownload\b/.test(tag)) continue;
    const href = tag.match(/\shref=(?:"(\/[^"]*)"|\{`(\/[^`]*)`\}|\{"(\/[^"]*)"\})/);
    if (!href) continue;
    const target = (href[1] ?? href[2] ?? href[3]).replace(/\$\{[^}]*\}/g, "x");
    if (!isPage(target, handlers) && isPage(target, routes)) lines.push(lineOf(src, m.index));
  }
  return lines;
}

/** Compares what was found with a list; returns one message per difference. */
export function compare(found, allowed, what, fix) {
  const problems = [];
  for (const [file, lines] of Object.entries(found)) {
    const max = allowed[file]?.[0] ?? 0;
    if (lines.length > max) problems.push(`${file}: ${lines.length} ${what} (line ${lines.join(", ")}), ${max} listed. ${fix}`);
  }
  for (const [file, [count]] of Object.entries(allowed)) {
    const now = found[file]?.length ?? 0;
    if (now < count) problems.push(`${file}: listed for ${count} ${what}, has ${now}. Lower or remove its entry in scripts/check-press-feedback.mjs.`);
  }
  return problems;
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

export function check(root) {
  const files = walk(path.join(root, "src")).filter((f) => /\.tsx?$/.test(f));
  const rel = (f) => path.relative(root, f).split(path.sep).join("/");
  const segments = (name) =>
    files
      .map(rel)
      .filter((f) => new RegExp(`^src/app/(.*/)?${name}\\.tsx?$`).test(f))
      .map((f) => f.split("/").slice(2, -1).filter((s) => !s.startsWith("(")));
  const routes = segments("page");
  const handlers = segments("route");
  const moves = {};
  const anchors = {};
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const m = findMoves(text);
    if (m.length) moves[rel(file)] = m;
    const a = findAnchors(text, routes, handlers);
    if (a.length) anchors[rel(file)] = a;
  }
  return [
    ...compare(moves, ALLOWED_MOVES, "moves by code", "A press uses usePressNav().go (src/components/usePressNav.ts); if nothing is pressed, list it with a reason."),
    ...compare(anchors, ALLOWED_ANCHORS, "plain <a> to an app page", "Use Link from @/components/Link."),
  ];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
  if (!existsSync(path.join(root, "src"))) throw new Error(`no src/ under ${root}`);
  const problems = check(root);
  if (problems.length) {
    console.error(`check-press-feedback: ${problems.length} problem(s)\n  ${problems.join("\n  ")}`);
    process.exitCode = 1;
  } else console.log("check-press-feedback: every press shows feedback, or is listed with a reason.");
}
