// The permission catalogue (src/lib/permissions/) against the database's
// idea of it, and against everything that names an activity. Part of
// `npm run lint`, so a mistyped key is a build failure and never a silent
// "no" (or worse, a silent "yes").
//
//   node scripts/check-permission-catalogue.mjs
//
// No database, no env: the database side is read from the migrations that
// seed permission_activities and role_permissions (0132 today), which is what
// dev and production run once applied. It checks
//   A  catalogue.ts and the seeded permission_activities are the same set, with
//      the same kind, area and sort, and no prerequisites on either side
//   B  every activity key written in the app (can(), requirePermission(), the
//      route registry) or in a migration (has_permission()) is in the catalogue
//   C  can() fails closed: no permissions, an unknown key, a bad level, a
//      missing cell; Admin yes for every known key; a read cell is not edit
//   D  stock, the pattern area: every role's answer for stock.count and
//      stock.delivery from the seeded cells equals what the predicates it
//      replaced (canStocktake, canRecordDelivery) said; recurring-job
//      eligibility holds no role list of its own (it asks role_can(), 0133)
//      and every cell it asks about is in the catalogue
//   E  the route registry: unique paths, a level only where the activity has
//      one, and every entry's page file guards with the same activity
//   F  every other page.tsx under src/app (layer 3 of §11 for the pages outside
//      the registry): each is in exactly one of three buckets, the registry (E),
//      PINNED (its guard, word for word, and every can() decision in its body),
//      or EXEMPT (no permission, with the reason why none is needed). A page in
//      none of them fails, so a new page cannot ship unpinned.
//      docs/decisions/2026-10-10-parity-layer-3-pages-outside-the-registry.md
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { register } from "node:module";

const root = process.cwd();
const src = pathToFileURL(join(root, "src") + "/").href;
register(
  "data:text/javascript," +
    encodeURIComponent(`
      export async function resolve(spec, ctx, next) {
        if (spec.startsWith("@/")) return next(${JSON.stringify(src)} + spec.slice(2) + ".ts", ctx);
        if (spec.startsWith(".") && !/\\.[a-z]+$/.test(spec)) return next(spec + ".ts", ctx);
        return next(spec, ctx);
      }`),
);
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { ACTIVITIES, isActivityKey } = await imp("src/lib/permissions/catalogue.ts");
const { can, parsePermissions } = await imp("src/lib/permissions/can.ts");
const { ROUTES } = await imp("src/lib/permissions/routes.ts");
const { JOB_NEEDS } = await imp("src/lib/recurring-jobs/eligibility.ts");
const { isPublicPath } = await imp("src/lib/public-paths.ts");

let fails = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
};

// ---- the database side, from the migrations ----
const migDir = join(root, "supabase/migrations");
const migrations = readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const RETIRE = /delete from permission_activities where key (?:= '([a-z_.]+)'|in \(([^)]*)\))/g;
const retiredKeys = (m) => (m[1] ? [m[1]] : [...m[2].matchAll(/'([a-z_.]+)'/g)].map((x) => x[1]));
const seeded = new Map(); // key -> { kind, area, sort }
const seededCells = []; // [role, activity, level]; a cell seeded for 'vet' is the doctor's (0172 renamed the key)
for (const f of migrations) {
  const sql = readFileSync(join(migDir, f), "utf8");
  if (!/permission_activities|role_permissions/.test(sql)) continue;
  for (const m of sql.matchAll(/\('([a-z_]+\.[a-z_]+)', '(level|yesno|readonly)', '([a-z]+)', (\d+)\)/g)) {
    seeded.set(m[1], { kind: m[2], area: m[3], sort: Number(m[4]) });
  }
  for (const m of sql.matchAll(/\('([a-z_]+)', '([a-z_]+\.[a-z_]+)', ([12])\)/g)) {
    seededCells.push([m[1] === "vet" ? "doctor" : m[1], m[2], Number(m[3])]);
  }
  // a later file retiring an activity (0212: facility.map) takes it, and its cells, out of what the database holds
  for (const m of sql.matchAll(RETIRE)) for (const k of retiredKeys(m)) {
    seeded.delete(k);
    for (let i = seededCells.length - 1; i >= 0; i--) if (seededCells[i][1] === k) seededCells.splice(i, 1);
  }
}

// ---- A ----
const fileKeys = ACTIVITIES.map((a) => a.key);
eq("A keys: no duplicates in the file", new Set(fileKeys).size, fileKeys.length);
eq("A sort: unique", new Set(ACTIVITIES.map((a) => a.sort)).size, ACTIVITIES.length);
eq("A the file and permission_activities are the same set", [...fileKeys].sort(), [...seeded.keys()].sort());
for (const a of ACTIVITIES) {
  const s = seeded.get(a.key);
  if (!s) continue;
  eq(`A ${a.key} kind, area, sort`, [a.kind, a.area, a.sort], [s.kind, s.area, s.sort]);
}
eq("A no prerequisites stated (permission_activities.requires is empty in 0132)", ACTIVITIES.filter((a) => a.requires.length).map((a) => a.key), []);

// ---- B ----
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
const used = []; // [where, key]
for (const f of walk(join(root, "src"))) {
  const text = readFileSync(f, "utf8");
  const rel = f.slice(root.length + 1).replaceAll("\\", "/");
  for (const m of text.matchAll(/\bcan\((?:[^()"]|\([^()]*\))*?,\s*"([a-z_]+\.[a-z_]+)"/g)) used.push([rel, m[1]]);
  for (const m of text.matchAll(/\brequirePermission\(\s*"([^"]+)"/g)) used.push([rel, m[1]]);
  for (const m of text.matchAll(/\bactivity:\s*"([^"]+)"/g)) used.push([rel, m[1]]);
}
// An activity a later file retires (0291: reference.add_while_recording) may be asked by the files before it, whose policies that
// file replaced; asked in the retiring file or after it, it is still a fault. Applied files are never edited, so this is the only way.
const retiredIn = new Map();
for (const f of migrations) {
  for (const m of readFileSync(join(migDir, f), "utf8").matchAll(RETIRE)) for (const k of retiredKeys(m)) retiredIn.set(k, f);
}
for (const f of migrations) {
  const sql = readFileSync(join(migDir, f), "utf8");
  for (const m of sql.matchAll(/\bhas_permission\(\s*'([^']+)'/g)) {
    if (retiredIn.has(m[1]) && f < retiredIn.get(m[1])) continue;
    used.push([f, m[1]]);
  }
}
const unknown = used.filter(([, k]) => !isActivityKey(k));
eq(`B every activity key written in the app or a migration exists (${used.length} found)`, unknown, []);

// ---- C ----
const cells = (o) => o;
const person = (cs, isAdmin = false) =>
  parsePermissions({
    role: { key: "x", name: "X" },
    is_admin: isAdmin,
    scopes: {},
    permissions: cells(cs),
  });
eq("C signed out (null) is no", can(null, "stock.count"), false);
eq("C undefined is no", can(undefined, "stock.count"), false);
eq("C no cell is no", can(person({}), "stock.count"), false);
eq("C a cell is yes", can(person({ "stock.count": 2 }), "stock.count"), true);
eq("C a read cell reads", can(person({ "medical.weight": 1 }), "medical.weight", "read"), true);
eq("C a read cell does not edit", can(person({ "medical.weight": 1 }), "medical.weight"), false);
eq("C an edit cell reads (edit includes read)", can(person({ "medical.weight": 2 }), "medical.weight", "read"), true);
eq("C an unknown key is no, even for Admin", can(person({}, true), "stock.cuont"), false);
eq("C a cell for an unknown key is dropped", can(person({ "stock.cuont": 2 }), "stock.cuont"), false);
eq("C a mistyped level is no", can(person({ "medical.weight": 2 }), "medical.weight", "raed"), false);
eq("C a malformed cell value is dropped", [can(person({ "stock.count": 3 }), "stock.count"), can(person({ "stock.count": "2" }), "stock.count")], [false, false]);
eq("C Admin is yes with no cells", can(person({}, true), "stock.delivery"), true);
eq("C parsePermissions(null) is null", parsePermissions(null), null);
eq("C parsePermissions(garbage) is null", [parsePermissions("x"), parsePermissions({}), parsePermissions({ role: {} })], [null, null, null]);

// ---- D ----
const ROLES = ["admin", "management", "staff", "doctor", "volunteer", "public_viewer"];
const forRole = (role) =>
  person(
    Object.fromEntries(seededCells.filter(([r]) => r === role).map(([, a, l]) => [a, l])),
    role === "admin", // Admin has no rows: a rule, not data
  );
// Truth tables of the predicates this PR deleted (STOCKTAKE_ROLES, DELIVERY_ROLES),
// in ROLES order, then a null role.
const LEGACY_COUNT = [true, true, true, false, true, false];
const LEGACY_DELIVERY = [true, true, true, false, false, false];
eq("D stock.count: each role as canStocktake said", ROLES.map((r) => can(forRole(r), "stock.count")), LEGACY_COUNT);
eq("D stock.delivery: each role as canRecordDelivery said", ROLES.map((r) => can(forRole(r), "stock.delivery")), LEGACY_DELIVERY);
eq("D no role at all: no to both", [can(null, "stock.count"), can(null, "stock.delivery")], [false, false]);
eq("D eligibility asks only about catalogue activities", JOB_NEEDS.filter((n) => !isActivityKey(n.activity)).map((n) => n.activity), []);
eq("D eligibility asks about both stock pages", ["stock.count", "stock.delivery"].filter((a) => !JOB_NEEDS.some((n) => n.activity === a)), []);

// ---- E ----
eq("E route paths are unique", new Set(ROUTES.map((r) => r.path)).size, ROUTES.length);
for (const r of ROUTES) {
  if (r.adminOnly) {
    // Admin only, no card and no activity (system status, Lutan 2026-11-17): the page asks requireAdminUser() and the entry names no activity.
    eq(`E ${r.path} is adminOnly and names no activity`, r.activity, undefined);
    const p = join(root, "src/app", r.path, "page.tsx");
    eq(`E ${r.path} guards with requireAdminUser()`, existsSync(p) && /requireAdminUser()/.test(readFileSync(p, "utf8")), true);
    continue;
  }
  const def = ACTIVITIES.find((a) => a.key === r.activity);
  eq(`E ${r.path} names a catalogue activity`, !!def, true);
  if (def?.kind === "yesno") eq(`E ${r.path} gives no level for a yes/no activity`, r.level, undefined);
  const page = join(root, "src/app", r.path, "page.tsx");
  const exists = existsSync(page);
  eq(`E ${r.path} has a page.tsx`, exists, true);
  if (!exists) continue;
  const text = readFileSync(page, "utf8");
  // No registry level means Edit, which a page may now state outright (2026-11-06) instead of taking the default.
  const level = r.level ? `,\\s*"${r.level}"` : `(?:,\\s*"edit")?`;
  if (r.anyOf) {
    // Several activities open the page: it must guard with requireRoute(path), which reads this very entry.
    eq(`E ${r.path} guards with requireRoute("${r.path}")`, text.includes(`requireRoute("${r.path}")`), true);
    continue;
  }
  if (r.alsoActivity) {
    // Two activities open the page: it must guard with requireAnyPermission naming both.
    const named = /requireAnyPermission\(\s*\[([^\]]*)\]/.exec(text)?.[1] ?? "";
    eq(
      `E ${r.path} guards with requireAnyPermission naming ${r.activity} and ${r.alsoActivity}`,
      named.includes(`"${r.activity}"`) && named.includes(`"${r.alsoActivity}"`),
      true,
    );
    continue;
  }
  eq(
    `E ${r.path} guards with requirePermission("${r.activity}")`,
    new RegExp(`requirePermission\\(\\s*"${r.activity.replace(".", "\\.")}"${level}\\s*\\)`).test(text),
    true,
  );
}

// ---- F ----
// Layer 3 for the pages E does not reach. Three buckets, and every page.tsx is in exactly one.
//
// PINNED: the page's guards, written exactly as the page writes them (whitespace aside), and the
// can() decisions in its body as "activity" or "activity:read" (`in` names a shared component
// that holds them instead). The guards are the *whole* set: requirePermission, requireFullResident,
// requireAnyPageIn, requireAdminUser, requireRole and any `if (…) refuseFor(…)`. A changed key or
// level, a guard added or dropped, or a can() that appears or changes, fails until this list says
// so. Each was read against what the page does, not copied from it: a page that writes is pinned
// at Edit. Where it is not, the entry carries `known` (what the page says today and the backlog
// item that fixes it): printed every run, not a failure, and a failure the day the page is fixed
// (STALE), so the list cannot defend the bug.
//
// What a `decides` pin proves is that the call is there with that key: not what it gates. That
// the edit page's form only renders when can(perms, "resident.record") is true is still read by a
// person (the decision file lists every one).
const FULL = "requireFullResident()";
const PINNED = {
  // One medicine or food of the hub (#mrhub t2): opens as the hub does; each section asks its own activity.
  "/medicines-food/medicine/[id]": { guards: ["if (!stockRead && !who && !settings) refuseFor(perms)"], decides: ["medical.prescriptions:read", "stock.medications", "stock.medications:read"] },
  "/medicines-food/food/[id]": { guards: ["if (!stockRead && !who && !settings) refuseFor(perms)"], decides: ["diets.settings", "medical.diet:read", "stock.diets", "stock.diets:read"] },
  "/vet/[id]": { guards: ['requirePermission("vet.patients", "read")'], decides: [] },
  "/medical/triage/[id]": { guards: ['requirePermission("medical.triage")'], decides: [] },
  // Add and edit pages under a registered list. Every one writes, so every one is at Edit.
  // The residents list: the doorway asks the activity its own read and Download ask (#rshel). No card with resident.record at read goes to /no-access.
  "/residents": { registered: true, guards: ['requirePermission("resident.record", "read")'], decides: ["resident.register", "resident.record:read", "visit.book", "medical.immunizations", "facility.signage_print:read"] },
  "/residents/new": { guards: ['requirePermission("resident.register")'], decides: [] },
  "/weight/new": { guards: ['requirePermission("medical.weight", "edit")'], decides: ["resident.record:read"] },
  "/weight/[id]/edit": {
    guards: ['requirePermission("medical.weight", "edit")'],
    decides: [],
  },
  "/prescriptions/new": { guards: ['requirePermission("medical.prescriptions", "edit")'], decides: ["medical.weight:read", "resident.record:read", "stock.medications"] },
  "/prescriptions/[id]/edit": {
    guards: ['requirePermission("medical.prescriptions", "edit")'],
    decides: ["medical.weight:read", "stock.medications"],
  },
  "/procedures/[id]/edit": { guards: ['requirePermission("medical.procedures", "edit")'], decides: [] },
  "/procedures/new": { guards: ['requirePermission("medical.procedures", "edit")'], decides: ["resident.microchip", "resident.record:read"] },
  "/blood-tests/new": { guards: ['requirePermission("medical.blood_tests", "edit")'], decides: ["resident.record:read"] },
  "/immunizations/new": { guards: ['requirePermission("medical.immunizations", "edit")'], decides: [] },
  "/diets/new": { guards: ['requirePermission("medical.diet", "edit")'], decides: ["resident.record:read"] },
  "/diets/[id]/edit": {
    guards: ['requirePermission("medical.diet", "edit")'],
    decides: [],
  },
  "/clinic-visits/new": { guards: ['requirePermission("visit.book")'], decides: ["clinics.doctors"] },
  // The read-only record of a visit: opens at Read (a dead resident's too); every control that writes asks can(... edit).
  "/bills/[id]": { guards: ["requirePermission(\"bills.all\")"], decides: [] },
  "/clinic-visits/[id]": { guards: ['requirePermission("medical.visits", "read")'], decides: ["medical.visits", "medical.blood_tests", "medical.prescriptions", "medical.weight", "medical.procedures", "bills.all"] },
  "/clinic-visits/[id]/edit": {
    guards: ['requirePermission("medical.visits", "edit")'],
    decides: ["clinics.doctors", "bills.all"],
  },
  "/outreach/new": { guards: ['requirePermission("community.outings", "edit")'], decides: [] },
  "/outreach/[id]/edit": { guards: ['requirePermission("community.outings", "edit")'], decides: ["social.library"] },
  "/management/donations/new": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  "/management/donations/e-donation": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  "/management/contacts/new": { guards: ['requirePermission("contacts.directory", "edit")'], decides: [] },
  // Suppliers (0338): the add form asks the edit level; a supplier's page opens at read and draws Archive / Restore only at edit and the Shelter Friend tag's link only with friends.manage.
  "/management/merch-shop/order/[id]": { guards: ['requirePermission("merch.manage", "read")'], decides: ["merch.manage"] },
  "/management/suppliers/new": { guards: ['requirePermission("suppliers.directory", "edit")'], decides: [] },
  "/management/suppliers/[id]/branches": { guards: ['requirePermission("suppliers.directory", "edit")'], decides: [] },
  // The supplier hub (#mrhub t5): each part also asks its source page's activity.
  // A redirect to /upcoming-visits kept for old links; out of the registry since #vvdup, so it is pinned here with its own guard.
  "/appointments": { guards: ['requirePermission("medical.visits", "read")'], decides: [] },
  "/suppliers/[id]": { guards: ['requirePermission("suppliers.directory", "read")'], decides: ["bills.all", "bills.reimburse", "clinics.list:read", "friends.manage", "medical.visits:read", "reports.expenses:read", "stock.delivery", "suppliers.directory"] },
  "/management/shelter-friends/[id]": { guards: ['requirePermission("friends.manage")'], decides: ["friends.manage"] },
  "/management/shelter-friends/new": { guards: ['requirePermission("friends.manage")'], decides: ["suppliers.directory"] },
  "/management/expenses/deposits": { guards: ['requirePermission("reports.expenses", "read")'], decides: ["bills.all", "bills.deposit_close"] },
  "/management/cashflow/fixed-outgoings": { guards: ['requirePermission("reports.cashflow", "edit")'], decides: [] },
  "/management/clinics/[id]/doctors": { guards: ['requirePermission("clinics.doctors")'], decides: ["clinics.list", "clinics.list:read"] },
  // Maintenance opens its add and edit pages at Read on purpose and shows a reader "read only"
  // instead of the form: the form is behind the body's can(perms, "maintenance.jobs") (Edit).
  "/maintenance/new": { guards: ['requirePermission("maintenance.jobs", "read")'], decides: ["maintenance.jobs", "maintenance.photos"] },
  "/maintenance/[id]/edit": { guards: ['requirePermission("maintenance.jobs", "read")'], decides: ["maintenance.jobs"] },
  // Detail pages: they open at the list's own level, and every control that writes asks can().
  "/maintenance/[id]": { guards: ['requirePermission("maintenance.jobs", "read")'], decides: ["bills.all", "bills.correct", "bills.record", "facility.enclosures:read", "maintenance.delete", "maintenance.jobs", "maintenance.photos", "maintenance.progress", "social.library", "translations.manage"] },
  "/clinics/[id]": { guards: ['requirePermission("clinics.list", "read")'], decides: ["clinics.doctors", "clinics.list", "medical.visits", "medical.visits:read", "visit.book"] },
  "/contacts/[id]": { guards: ['requirePermission("contacts.browse")'], decides: ["contacts.directory", "friends.manage"] },
  // Kennel tag artwork (#qr3dp): the same links /enclosures already offers to copy, so reading enclosures is the whole gate.
  "/enclosures/tags": { guards: ['requirePermission("facility.enclosures", "read")'], decides: ["facility.signage_print:read"] },
  "/enclosures/[id]": { guards: ['requirePermission("facility.enclosures", "read")'], decides: ["facility.enclosures", "maintenance.jobs", "maintenance.jobs:read", "resident.record:read", "resident.who_and_where:read"] },
  "/projects/[id]": { guards: ['requirePermission("projects.folders", "read")'], decides: ["photos.approve", "projects.folders", "projects.photos", "projects.publish", "reference.origins:read", "text.approve", "translations.manage"] },
  // A donation's own page is the receipt: issuing it is the yes/no activity, and nothing else.
  "/management/donations/[id]": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  "/management/donations/donors": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  "/management/donations/donors/new": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  "/management/donations/donors/[id]": { guards: ['requirePermission("donation.receipt")'], decides: [] },
  // Sponsorship drives (0210). The gifts on an appeal's page are read only by a login that may also read donations.
  "/management/sterilisation-drives/new": { guards: ['requirePermission("website.content", "edit")'], decides: [] },
  "/management/sterilisation-drives/[id]": { guards: ['requirePermission("website.content", "edit")'], decides: ["text.approve"] },
  "/management/campaigns/new": { guards: ['requirePermission("appeal.run")'], decides: [] },
  "/management/campaigns/[id]": { guards: ['requirePermission("appeal.run")'], decides: ["appeal.medical_photo", "donation.receipt", "text.approve"] },
  "/management/campaigns/[id]/preview": { guards: ['requirePermission("appeal.run")'], decides: ["donation.receipt"] },
  // Fundraising events (0312, 0314). One activity reads and writes everything on these pages.
  "/management/events/new": { guards: ['requirePermission("events.run")'], decides: ["appeal.run", "events.run", "projects.folders:read"] },
  "/management/events/[id]": { guards: ['requirePermission("events.run")'], decides: ["appeal.run", "photos.approve", "projects.folders:read", "text.approve"] },
  // The meme library (0223). A meme's page opens at the list's Read; Record a share, Edit and Archive ask Edit in the body.
  "/memes/new": { guards: ['requirePermission("social.library", "edit")'], decides: [] },
  "/memes/make": { guards: ['requirePermission("social.library", "edit")'], decides: [] },
  "/memes/[id]": { guards: ['requirePermission("social.library", "read")'], decides: ["social.library", "social.library_manage"] },
  "/memes/[id]/edit": { guards: ['requirePermission("social.library", "edit")'], decides: [] },
  // The reels library (0322, split off social.library by 0329): same shape as the memes above, plus the # picker, drawn only with resident.who_and_where at Read (the activity its own search asks).
  "/reels/new": { guards: ['requirePermission("social.reels", "edit")'], decides: ["resident.who_and_where:read"] },
  "/reels/[id]": { guards: ['requirePermission("social.reels", "read")'], decides: ["social.reels", "social.reels_manage"] },
  "/reels/[id]/edit": { guards: ['requirePermission("social.reels", "edit")'], decides: ["resident.who_and_where:read"] },

  // The resident's own pages. requireFullResident() is resident.record at Read plus "not a
  // who-and-where login" (0134); the decision that matters, may this person do the thing, is the
  // body's can(), which the page asks before it renders the form.
  // The record hub: a who-and-where login is redirected to /r/ before this guard (redirect() is not
  // a guard, so it is not listed), and every control on it that writes asks can().
  "/residents/[id]": { guards: [FULL], decides: ["placement.death", "placement.death_withdraw", "translations.manage", "resident.microchip", "resident.adoption_news", "appeal.run", "medical.diet", "medical.immunizations", "medical.visits", "medical.prescriptions", "medical.weight", "medical.procedures", "resident.record", "resident.record:read"] },
  "/residents/[id]/edit": { guards: [FULL], decides: ["photos.approve", "placement.hospital", "placement.move", "placement.rehome", "resident.record", "text.approve"] },
  // The Medical timeline (#rtmln t3): each kind is read under its own list's activity in src/lib/timeline/medical.ts (MEDICAL_KIND_READS), not in the page. The Placement timeline (t4) likewise, PLACEMENT_KIND_READS in src/lib/timeline/placement.ts.
  "/residents/[id]/timeline": { guards: [FULL, "if (!canMedical && !canPlacement) refuseFor(perms)"], decides: [] },
  "/residents/[id]/move": { guards: [FULL], decides: ["placement.move"] },
  "/residents/[id]/hospital": { guards: [FULL], decides: ["placement.hospital"] },
  "/residents/[id]/hospital/return": { guards: [FULL], decides: ["placement.hospital"] },
  "/residents/[id]/rehome": { guards: [FULL], decides: ["placement.rehome"] },
  "/residents/[id]/rehome/return": { guards: [FULL], decides: ["placement.rehome"] },
  "/residents/[id]/archive-files": { guards: [FULL], decides: [] },
  "/residents/[id]/deceased": { guards: [FULL], decides: ["placement.death"] },
  "/residents/[id]/deceased/undo": { guards: [FULL], decides: ["placement.death_withdraw"] },
  "/residents/[id]/adoption-updates/new": {
    guards: [FULL],
    decides: ["photos.approve", "resident.adoption_news", "text.approve"],
    in: "src/app/residents/[id]/adoption-updates/AdoptionUpdatePage.tsx",
  },
  "/residents/[id]/adoption-updates/[updateId]/edit": {
    guards: [FULL],
    decides: ["photos.approve", "resident.adoption_news", "text.approve"],
    in: "src/app/residents/[id]/adoption-updates/AdoptionUpdatePage.tsx",
  },
  // A record tab: the tab's own activity at Read, from SECTION_READS in src/lib/residents/section-reads.ts (pinned
  // below; the hub reads the same map to draw its tiles), on top of the record. Its writes are per row, on the tab's add/edit pages above.
  "/residents/[id]/[section]": {
    guards: ['requireFullResident(sectionRead(section), "read")'],
    inDir: "src/app/residents/[id]/[section]/sections",
    decides: ["medical.archive", "medical.visits", "medical.prescriptions", "medical.diet", "medical.weight", "medical.procedures", "medical.immunizations", "medical.blood_tests", "photos.approve", "photos.medical_add", "photos.resident_add", "photos.resident_manage", "photos.resident_medical:read", "resident.adoption_news", "social.library", "visit.book", "medical.blood_tests:read", "medical.prescriptions:read", "medical.procedures:read", "medical.weight:read"],
    table: {
      name: "SECTION_READS",
      in: "src/lib/residents/section-reads.ts",
      want: {
        housing: "resident.record",
        photos: "resident.record",
        "adoption-updates": "resident.record",
        immunizations: "medical.immunizations",
        "clinic-visits": "medical.visits",
        prescriptions: "medical.prescriptions",
        diet: "medical.diet",
        weight: "medical.weight",
        procedures: "medical.procedures",
        "blood-tests": "medical.blood_tests",
      },
    },
  },

  // The three landings: a grid of the registry's own pages, open to whoever opens one of them.
  "/admin": { guards: ['requireAnyPageIn("settings")'], decides: [] },
  "/management": { guards: ['requireAnyPageIn("management")'], decides: [] },
  "/operations": { guards: ['requireAnyPageIn("operations")'], decides: [] },
  // The six subject hubs and two sub-hubs (#nvsix t2): /hub/<key>, open to whoever opens one page under it.
  "/hub/[hub]": { guards: ["requireAnyPageInHub(hub)"], decides: [] },

  // Admin rules, not activities (§6: a power only one role holds is not a cell): who signs in,
  // and seeing another role's home screen.
  // Settings → Assistant log: Admin only, no card (docs/decisions/2026-10-30-assistant-could-not-help-log.md).
  // Settings → Recent changes: Admin only, on purpose (Lutan, 2026-11-02); audit.view and audit.undo retired in 0301.
  "/admin/security/verify": { guards: ["requireAdminUser()"], decides: [] },
  // Settings → Stocktaking (stocktaking-switches-app): the two ON/OFF switches. Admin at 2-step, like Security.
  "/home/[role]": { guards: ["if (!mine?.isAdmin) refuseFor(mine)"], decides: [] },
  // A group on a role's home (0241): for whoever holds the group's role, or Admin; anyone else gets "not found". It
  // grants nothing: its tiles are cardTilesFor()'s, drawn against the reader's own cells, and each page guards itself.
  "/home/group/[id]": { guards: ["if (!mine || !entersApp(mine)) refuseFor(mine)"], decides: [] },
  // Who does what: Admin, or a role holding the Who does what card (roles.view, 0262). opensWhoDoesWhat() asks it in one place.
  "/admin/who-does-what/details": { guards: ["if (!opensWhoDoesWhat(perms)) refuseFor(perms)"], decides: [] },
  "/admin/who-does-what/features": { guards: ["if (!opensWhoDoesWhat(perms)) refuseFor(perms)"], decides: [] },
  // Settings → Who does what → Open a role's home: Admin only, the same refusal /home/[role] asks (home-simulation-subpage). No card: Admin sits outside the card system.
  "/admin/who-does-what/simulate": { guards: ["if (!perms?.isAdmin) refuseFor(perms)"], decides: [] },
  // Settings → Diets, the recipe book (diets-recipe-book): the one guard /admin/diets asks, diets.settings since 0340 (#d3cw7).
  "/admin/diets/[id]": { guards: ['requirePermission("diets.settings")'], decides: [] },
  // Settings → Origins (0609, #ostry): the list and one origin open at read; Add, Remove and Save are drawn and accepted only at edit.
  "/admin/origins/[id]": { guards: ['requirePermission("reference.origins", "read")'], decides: ["projects.folders:read", "reference.origins"] },
  "/admin/diets/ingredients": { guards: ['requirePermission("diets.settings")'], decides: [] },
  "/admin/diets/ingredients/[id]": { guards: ['requirePermission("diets.settings")'], decides: ["stock.diets:read"] },
  // Settings → Website → Pages → Edit: one public page's wording and the photo beside its heading,
  // on a page of its own rather than the popup the Pages tab used to open. Reached only from that
  // tab, so it carries the same guard as /admin/website; its controls ask website.content (the page
  // save and the photo) and translations.manage (the panels), each its own action's activity.
  "/admin/website/pages/[slug]": { guards: ['requirePermission("website.content", "read")'], decides: ["website.content", "translations.manage", "website.propose", "website.content:read"] },
  "/bills": { guards: ["if (!canUseBills(perms)) refuseFor(perms)"], decides: ["bills.all"] },
};

// EXEMPT: no permission guard, and the reason none is needed. `public: true` is also checked
// against src/lib/public-paths.ts, the list the proxy lets through signed out. Every other path
// is behind the proxy's gate (src/lib/supabase/proxy.ts): signed in, and a role that opens the
// app, before the page runs. A reason that only says "hub" or "public" is not a reason.
const APP = "Behind the proxy's gate (signed in, a role that opens the app).";
const EXEMPT = {
  "/access-requested": { why: "Where a signed-in login with no role at this shelter lands (#rqoth.t5), instead of being signed out again with a refusal it could do nothing about. It holds no card on purpose and cannot hold one: the people who see it have none at all, so a card would make the page unreachable by its own readers. It grants nothing and shows nothing from the app - a fixed sentence, logging the login's own request to join,, the signed-in address, a mailto for the shelter, and Sign out. What it reads is my_shelters(), which answers about auth.uid() only and the login may call itself, to pick which of the three sentences is true: nothing anywhere (a real access request), a role at another shelter only, or a role here that was archived. The proxy lets a role-less login through to it the way it does the shelter chooser, so the redirect cannot loop, and the page sends any login that does hold a role on to the app or the website." },
  "/adopter-update": { why: "The adopter's own page (#l5gxn). Not behind the app gate: the proxy lets a login with no staff card here only when its verified email is a live contact, and the page asks again (loadAdopterScope). It holds no card on purpose." },
  "/platform": { why: "The product-administrator list (#shmgt), outside the card system by Lutan's decision of 2026-11-18: the page asks is_product_admin() in the database and answers not-found to anyone not on the list. No card, role or cell is read; it is the third named exception, recorded under outsideTheCardSystem.productAdmin." },
  "/platform/content": { why: "The product site's words and photos (#pcmsx): outside the card system like /platform, by Lutan's decision of 2026-11-18. The page asks is_product_admin() and answers not-found to anyone not on the list; the writes need aal2 and the database functions (0441) refuse anyone else. No card, role or cell is read." },
  "/platform/content/faq": { why: "The product FAQ questions (#fqcon): the same gate as /platform/content, which it is a screen of. The page asks is_product_admin() and answers not-found to anyone not on the list; the one write is the content store function (0441), which needs is_product_admin() and aal2. No card, role or cell is read." },
  "/demo": { public: true, why: "The demo shelter's front door (#trial): one button, reachable signed out because /demo is in PUBLIC_PATHS; not found on every other shelter." },
  "/platform/status": { why: "The Shelter status page (#dhlth t7): outside the card system like /platform, by Lutan's decision of 2026-11-18. The page asks is_product_admin() and answers not-found to anyone not on the list; it reads product_admin_* functions and the two waiting functions, all of which refuse anyone else, and draws counts only. Its one write is the alert-mail tick (saveProductAlertMail), which re-checks is_product_admin() and aal2. No card, role or cell is read." },
  "/platform/uat-refresh": { why: "Refresh UAT from production (#uatrf t7): outside the card system like /platform, by Lutan's decision of 2026-11-18. The page asks is_product_admin() and answers not-found to anyone not on the list; it reads product_admin_uat_refresh_runs / product_admin_uat_refresh_tables (0538, is_product_admin()), and the two writes are product_admin_start_uat_refresh / product_admin_cancel_uat_refresh (0538), which need is_product_admin() and aal2. No card, role or cell is read." },
  "/platform/content/spending": { why: "The project's own cost record (#cstrn): the same gate as /platform/content, which it is a screen of. The page asks is_product_admin() and answers not-found to anyone not on the list; the writes are product_admin_save_platform_cost / product_admin_delete_platform_cost (0503), which need is_product_admin() and aal2. No card, role or cell is read." },
  "/platform/export/[token]": { public: true, why: "A leaving shelter's download page (0495): the visitor has no login. The unguessable token in the path is the only key and the database checks it (shelter_export_link_files, hash match, unexpired); it lists two file names and the shelter's name, and each file is taken once. Reachable signed out because /platform/export/ is in PUBLIC_PATH_PREFIXES." },
  "/platform/enquire": { public: true, why: "The public shelter enquiry form (#shsup) on the platform front door: the same form for every visitor, no sign-in, nothing read. Only the host check applies. Reachable signed out because /platform/enquire is in PUBLIC_PATHS (exact path); the console beside it stays product-admin only." },
  "/platform/shelters": { why: "The shelter chooser (#apxld): a directory of links to the shelters the signed-in login holds a role at, read through my_shelters() (answers only about auth.uid(); no card exists for 'which shelters am I at', docs/decisions/2026-11-21-my-shelters-function.md). Signed out goes to the ordinary sign-in; no shelters gives a sentence saying so, and a shelter with no address or a closed one is listed with the reason and no link (#shmis). The proxy lets any signed-in login through, with or without a role at this host (src/lib/supabase/proxy.ts); every entry is a plain link, so no action needs a card." },
  "/platform/features/[slug]": { public: true, why: "A product feature page (#psubp), the detail behind one band of /platform/about: the dictionary's words with the console's lines (page 'feature-<slug>') laid over them, read from the public view public_platform_content (0441) through loadProductPage(), by the page and by generateMetadata alike; every row of that view is public by intent, and no shelter or account is listed. Reachable signed out because /platform/features/ is in PUBLIC_PATH_PREFIXES and LOCKED_PUBLIC_PATH_PREFIXES; the links on it are plain links, none an action." },
  "/platform/faq": { public: true, why: "The questions page (#cjfaq): fixed answers from the dictionaries about sign-in, where records live, backups, languages and leaving. Reachable signed out because /platform/faq is in PUBLIC_PATHS (src/lib/public-paths.ts); reads only the home page words for its nav, lists no shelter or account and offers no action." },
  "/platform/cooper": { public: true, why: "Cooper's page (#cpstr): the product administrator's own words and photo for the product site, read from the public view of platform_content (page 'cooper'); not-found until its heading line exists. Reachable signed out because /platform/cooper is in PUBLIC_PATHS (src/lib/public-paths.ts); no shelter or account is listed and no action is offered." },
  "/platform/spending": { public: true, why: "Where the contributions go (#cstrn): the project's own costs, read from the public view public_platform_costs (0503), with the page's words from the dictionary and public_platform_content; every row of both views is public by intent, no shelter or account is listed and no app table is read. Reachable signed out because /platform/spending is in PUBLIC_PATHS (src/lib/public-paths.ts); the links on it are plain links, none an action." },
  "/platform/about": { public: true, why: "The product page (#apxld) at the platform front door: the dictionary's words with the console's lines (page 'home') laid over them, read from the public view public_platform_content (0441) through loadProductPage(), by the page and by generateMetadata alike; every row of that view is public by intent, and no shelter or account is listed. Reachable signed out because /platform/about is in PUBLIC_PATHS (exact path); the links on it are plain links, none an action." },
  "/admin/role-draft": { why: "A redirect to /admin/who-does-what, which carries the guard (who-does-what-edit retired the page and kept the address)." },
  "/": { public: true, why: "The public home page. Reads the session only to choose the header; shows nothing from the app." },
  "/login": { public: true, why: "Sign-in. There is no one to ask a permission of yet." },
  "/login/forgot": { public: true, why: "Password reset request: sign-in's own page." },
  "/login/request": { public: true, why: "Asking for an account: sign-in's own page." },
  "/privacy": { public: true, why: "Static privacy notice; Google's consent screen links to it." },
  "/adopt": { public: true, why: "Public website: reads public_resident_profiles, the anonymous tier (§6)." },
  "/adopt/[id]": { public: true, why: "Public website: one public_resident_profiles row." },
  "/adopt/journey/[id]": { public: true, why: "Public website: one recently adopted animal's journey, from public_recent_adoptions, public_resident_cards and public_adoption_updates only." },
  "/adopt/[id]/origin": { public: true, why: "Public website: the approved story, photos and videos of where a listed animal came from, from public_resident_cards' resident view, public_origin_stories and public_origin_media only." },
  "/adopt/media/[id]": { public: true, why: "Public website: every approved photo and video of one animal, from public_resident_photos, public_resident_cards and public_adoption_updates only." },
  "/adopt/stories/[id]": { public: true, why: "Public website: the public_adoption_updates rows an adopter agreed to share about one animal." },
  "/campaigns": { public: true, why: "Public website: reads public_appeals, the anonymous tier (0210); drafts are excluded in SQL." },
  "/events": { public: true, why: "Public website: reads public_fundraising_events, the anonymous tier (0314); drafts, cancelled events and unapproved photos are excluded in SQL." },
  "/events/[id]": { public: true, why: "Public website: one public_fundraising_events row and its approved public_fundraising_event_photos." },
  "/campaigns/[id]": { public: true, why: "Public website: one public_appeals row and its public_appeal_photos." },
  "/services/sterilisation": { public: true, why: "Public website: public_desexing_drives (0233), the drive and a count of places left, never a sign-up." },
  "/services/report-animal": { public: true, why: "Public website: a form that writes one report as anon (0372) and reads nothing back." },
  "/adopt/international": { public: true, why: "Public website: static page from site_content." },
  "/our-work": { public: true, why: "Public website: the public_projects views (0042)." },
  "/our-work/[id]": { public: true, why: "Public website: one public_projects row." },
  "/about": { public: true, why: "Public website: a site_pages page (SitePageView), the same text for every visitor, signed in or not." },
  "/foster": { public: true, why: "Public website: a site_pages page (SitePageView), the same text for every visitor, signed in or not." },
  "/volunteer": { public: true, why: "Public website: a site_pages page (SitePageView), the same text for every visitor, signed in or not." },
  "/donate": { public: true, why: "Public website: a site_pages page (SitePageView), the same text for every visitor, signed in or not." },
  "/friends": { public: true, why: "Public website: public_shelter_friends (0076)." },
  "/shop": { public: true, why: "Public website: public_shop_links (0285), shown entries only." },
  "/shop/merch": { public: true, why: "Public website: public_merch_products and public_merch_variants (0369), shown entries only." },
  "/shop/merch/checkout": { public: true, why: "Public cart and order form for a signed-out buyer; the order is written by the server action, which re-prices everything." },
  "/shop/merch/order/[id]": { public: true, why: "Public order status read by the order unguessable id; shows status and tracking only." },
  "/friends/join": { public: true, why: "Public website: a site_pages page (SitePageView), the same text for every visitor, signed in or not." },
  "/r/[code]": {
    public: true,
    why: "A resident's RFID card: the public card (public_resident_cards) for anyone; a signed-in reader is sent on to the record, by the body's can().",
    decides: ["resident.record:read"],
  },
  "/e/[id]": {
    public: true,
    why: "An enclosure's QR code: the public enclosure (public_enclosures) for anyone; a reader of enclosures is sent on to /enclosures/[id] (whose guard E pins).",
    decides: ["facility.enclosures:read"],
  },
  "/no-access": { why: `The refusal page every guard sends to. It must open for a person with no permission, or a refusal loops. ${APP}` },
  "/account/password": { why: `Changing your own password: every signed-in login must be able to, and the proxy sends one on a temporary password nowhere else. Asks only for a user.` },
  "/account/nav-layout": { why: `A login arranges its own menu (#nvsix t7): layout only, saved on its own rows, and every page is still re-checked against its cards when drawn, so it widens nothing. Any signed-in login that enters the app may; asks only for a user.` },
  "/account/home-screen-icons": { why: `Pictures for the pages this login can open, to put on a phone home screen. Any signed-in login may have them; the list is routesFor(perms), so it shows only the pages that login already opens. Asks only for a user.` },
  "/home": { why: `The dispatcher every app role lands on: sends each to its configured home, or shows the tiles homeTilesFor(perms) derives from the registry, so every tile is a page E pins. Refuses a role that does not open the app. ${APP}` },
  "/my": {
    why: `A person's own task list; each list in it is loaded only behind can() for its activity, so the page shows nothing a role may not see. ${APP}`,
    decides: ["maintenance.jobs:read", "maintenance.progress", "recurring.do_any", "recurring.do_own", "recurring.manage"],
  },
  "/manual": { why: `The user manual: text for every app role; the body greys the topics that are not the reader's but hides none. ${APP}` },
  "/releases": { why: `What changed in each release, for every app role. The environment line is shown to Admin only (perms.isAdmin). ${APP}`, decides: [] },
  "/assistant": {
    why: `The assistant: a role without assistant.ask gets the "can't use" note and nothing is loaded (the body's can()). ${APP}`,
    decides: ["assistant.ask"],
  },
  "/management/medication-list": { why: "Not a page any more: a redirect to /operations/medication-list (which E pins), kept for old links. Renders nothing." },
};

const appDir = join(root, "src/app");
const pages = walk(appDir)
  .filter((f) => /[\\/]page\.tsx$/.test(f))
  .map((f) => {
    const dir = f.slice(appDir.length, -"page.tsx".length).replaceAll("\\", "/").replace(/\/$/, "");
    // A route group "(x)" is not part of the address.
    return { file: f, path: dir.split("/").filter((s) => !/^\(.*\)$/.test(s)).join("/") || "/" };
  });
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const norm = (s) => s.replace(/\s+/g, " ").replace(/\(\s/g, "(").replace(/\s\)/g, ")");
const guardsIn = (text) =>
  [
    ...text.matchAll(/\b(?:requirePermission|requireFullResident|requireAnyPageIn|requireAnyPageInHub|requireAdminUser|requireRole)\((?:[^()]|\([^()]*\))*\)/g),
    ...text.matchAll(/\bif \((?:[^()]|\([^()]*\))*\) refuseFor\(\w+\)/g),
  ]
    .map((m) => norm(m[0]))
    .sort();
const decidesIn = (text) =>
  [...new Set([...text.matchAll(/\bcan\((?:[^()"]|\([^()]*\))*?,\s*"([a-z_]+\.[a-z_]+)"(?:\s*,\s*"([a-z]+)")?\s*\)/g)].map((m) => (m[2] === "read" ? `${m[1]}:read` : m[1])))].sort();
const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

const registered = new Set(ROUTES.map((r) => r.path));
const known = [];
for (const { file, path } of pages) {
  // `registered: true` on a pin keeps its body check for a page that is ALSO in the registry (/residents, #nvsix t1): E reads its guard,
  // F still pins every can() decision its body makes, which the registry entry does not describe.
  const alsoPinned = registered.has(path) && PINNED[path]?.registered === true;
  const buckets = [registered.has(path) && "the registry", path in PINNED && !alsoPinned && "PINNED", path in EXEMPT && "EXEMPT"].filter(Boolean);
  if (buckets.length !== 1) {
    eq(`F ${path} is in exactly one bucket (registry, PINNED or EXEMPT)`, buckets, buckets.length ? [buckets[0]] : ["one of them"]);
    if (!buckets.length) console.log(`     A new page: add it to PINNED with its guard, or to EXEMPT with why it needs none (scripts/check-permission-catalogue.mjs, section F).`);
    continue;
  }
  if (registered.has(path) && !alsoPinned) continue; // E's
  const text = stripComments(readFileSync(file, "utf8"));
  const guards = guardsIn(text);
  const pin = PINNED[path];
  if (pin) {
    const want = pin.guards.map(norm).sort();
    if (pin.known && sameSet(guards, pin.known.has.map(norm))) {
      known.push(`${path}: guards ${pin.known.has.join(", ")}; should be ${pin.guards.join(", ")} (backlog: "${pin.known.item}")`);
    } else {
      eq(`F ${path} guards with ${pin.guards.join(" + ")}`, guards, want);
      if (pin.known && sameSet(guards, want)) eq(`F ${path} STALE: fixed, remove its \`known\` entry`, "known entry", "no entry");
    }
    // `inDir`: the page's section renderers live beside it; the guard is still read from the page alone.
    const dirText = pin.inDir
      ? readdirSync(join(root, pin.inDir))
          .filter((n) => /\.tsx?$/.test(n))
          .map((n) => stripComments(readFileSync(join(root, pin.inDir, n), "utf8")))
          .join("\n")
      : "";
    const body = pin.in ? stripComments(readFileSync(join(root, pin.in), "utf8")) : text + dirText;
    eq(`F ${path} body decides with can(${pin.decides.join(", ") || "nothing"})`, decidesIn(body), [...pin.decides].sort());
    if (pin.table) {
      const tableText = pin.table.in ? stripComments(readFileSync(join(root, pin.table.in), "utf8")) : text;
      const block = tableText.match(new RegExp(`\\b${pin.table.name}\\b[^=]*=\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      const got = Object.fromEntries([...block.matchAll(/"?([a-z-]+)"?\s*:\s*"([a-z_.]+)"/g)].map((m) => [m[1], m[2]]));
      eq(`F ${path} ${pin.table.name} maps each tab to its activity`, got, pin.table.want);
    }
  } else {
    const ex = EXEMPT[path];
    eq(`F ${path} is exempt with no guard of its own`, guards.filter((g) => !g.startsWith("if (")), []);
    if (ex.public) eq(`F ${path} is public in src/lib/public-paths.ts`, isPublicPath(path.replace(/\[[^\]]+\]/g, "x")), true);
    eq(`F ${path} body decides with can(${(ex.decides ?? []).join(", ") || "nothing"})`, decidesIn(text), [...(ex.decides ?? [])].sort());
  }
}
for (const p of [...Object.keys(PINNED), ...Object.keys(EXEMPT)]) {
  if (!pages.some((pg) => pg.path === p)) eq(`F ${p} STALE: listed but has no page.tsx`, "listed", "removed");
}
eq("F every EXEMPT entry gives a reason", Object.entries(EXEMPT).filter(([, e]) => !e.why || e.why.length < 40).map(([p]) => p), []);
console.log(
  `F ${pages.length} pages: ${pages.filter((p) => registered.has(p.path)).length} in the registry, ` +
    `${Object.keys(PINNED).length} pinned, ${Object.keys(EXEMPT).length} exempt`,
);
for (const k of known) console.log(`KNOWN ${k}`);

// ---- G ----
// Every "use server" file under src/app names an activity or an admin check, or is listed here with the
// reason it needs neither. Found 2026-10-11: a grep for writers with no can() turned up 8 areas, and the
// reading found all 8 guarded (diets and medications by canEditItemSettings, which the grep did not see), so
// this reads the helper names too. A file that uses the service-role client has a second test: nothing but
// code decides there, so the admin check must be in the file itself and the allow-list does not excuse it.
// docs/decisions/2026-10-12-writers-without-can-read.md
const GUARD = /\b(?:can|requirePermission|requireAdminUser|assertAdminRole|hasAdminRole|canEditItemSettings|refuseUnlessAdmin)\(/;
const ADMIN_CHECK = /\b(?:requireAdminUser|assertAdminRole|hasAdminRole|refuseUnlessAdmin)\(/;
const NO_ACTIVITY = {
  "management/suppliers/picker-actions.ts": "the supplier picker's read (#spfav): it has no card of its own, as the picker sits on forms opened by several cards; session client only, so the select policies on suppliers, supplier_kinds and bill_kinds decide what each login gets, and it writes nothing (the star is in ./actions.ts, which asks suppliers.directory)",
  "releases/actions.ts": "one release's notes read when it is opened (#pgown t5): /releases is for every signed-in login and has no card; the action returns nothing without a signed-in login and filters notes for the reader as the page does",
  "admin/setup/import/actions.ts": "the setup spreadsheet uploads (#bulku): every action first asks canImportSheet(perms, sheet) (src/lib/onboarding/import/access.ts), which is can() on the activity that sheet's own table policy asks (facility.enclosures, resident.register, contacts.add, placement.move or placement.rehome); session client only, so RLS asks the same again",
  "upload-centre-actions.ts": "the upload centre (#updct): it has no card of its own. recordDocumentUpload asks offeredTypes() (src/lib/uploads/document-types.ts), which asks, per document type, the activity that type's own route asks (bills.general, bills.utilities, maintenance.bills, stock.delivery, photos.resident_add, photos.shelter_add), and document_uploads' own policies (0480) ask the same per type; discard is the same policy",
  "platform/access-actions.ts": "a shelter's access as a backup to its own Admin (#shsec): PADMIN is a list of people outside the card system, so there is no activity to ask; each action re-checks is_product_admin() and aal2, and the 0438 functions (product_admin_access_add replaced by 0443, same two checks) raise for anyone else. It only hands out roles the shelter already has and touches no card",
  "platform/content/actions.ts": "save, delete and photo-upload of the product site's lines (#pcmsx): the product-admin list is outside the card system, so there is no activity to ask; each action re-checks is_product_admin() and aal2, and product_admin_set_platform_content / product_admin_delete_platform_content (0441) re-check both in the database",
  "platform/uat-refresh/actions.ts": "start and stop a UAT refresh (#uatrf t7): the product-admin list is outside the card system, so there is no activity to ask; each action re-checks is_product_admin() and aal2, and product_admin_start_uat_refresh / product_admin_cancel_uat_refresh (0538) re-check both in the database",
  "platform/content/spending/actions.ts": "save and delete of the project's own costs (#cstrn): the product-admin list is outside the card system, so there is no activity to ask; each action re-checks is_product_admin() and aal2, and the two 0503 functions re-check both in the database",
  "platform/actions.ts": "add and remove a product administrator (#shmgt): PADMIN is a list of people outside the card system, so there is no activity to ask; each action re-checks is_product_admin() and aal2, and 0411's policies (is_product_admin() plus a restrictive aal2 policy) are the security",
  "services/report-animal/actions.ts": "the public report-an-animal form, signed out by definition: written as the anon role with insert-only column grants (0372), so the database decides; it never reads a report back",
  "shop/merch/checkout/actions.ts": "the public checkout, signed out by definition: placeOrder (src/lib/merch/checkout.ts, recorded in the hard-coded-security registry) takes only variant ids and quantities and re-reads every price from the tables",
  "access-requested/actions.ts": "ask again after a refusal (#pgchk t125): the asker holds no role here by definition, so there is no card to ask; it takes the user from auth.getUser(), refuses a login that holds a role here, and reopens only its own declined row, three times a day",
  "adopter-update/actions.ts": "an adopter holds no staff card on purpose (#l5gxn): sendAdopterUpdate verifies the email, takes the contact from loadAdopterScope and asks adopter_may_submit(contact, resident) before the one insert",
  "adopt/update/actions.ts": "the anonymous update form on the public adoption pages (#adupd): a visitor holds no card and no login by design; sendWebsiteUpdate inserts one adoption_update_submissions row, which is NOT part of any animal record — it reaches a resident only when a staff member holding resident.adoption_news attaches it. Honeypot, per-caller throttle and length caps first, and it answers a matched, quarantined and email-less send alike so the form cannot be used to ask whether an address is a known contact",
  "platform/enquire/actions.ts": "the public shelter enquiry (#shsup): a stranger holds no card and no login by design; submitEnquiry inserts one shelter_enquiries row, reads nothing back and answers every outcome alike (honeypot, per-address throttle, length caps first)",
  "services/sterilisation/actions.ts": "the public sign-up, signed out by definition: written as the anon role with insert-only column grants (0233), so the database gate decides; it never reads a sign-up back",
  "hub/[hub]/actions.ts": "dismisses a New mark on a menu page by setting a cookie of page paths (#nvsix t8); layout only, grants nothing, and accepts only paths in the route registry",
  "account/nav-layout/actions.ts": "saves the signed-in login's own menu layout on its own rows (0612); layout only, widens nothing, and every page it names is re-checked against the login's cards at render",
  "account/password/actions.ts": "changes the signed-in user's own password and name; its one service-role call clears their own must-change flag after the password check",
  "medical/scan-actions.ts": "leaves or clears a five-minute waiting cookie and nothing else; startCardWait refuses unless canOpen(perms, route) for the job's own page, and /scan/arrive re-checks it at the redirect",
  "demo/actions.ts": "signed out by definition (#trial): signs a visitor in as the one demo guest, only on the demo shelter; what the guest may do is its view cards",
  "login/actions.ts": "signed out by definition: the sign-in itself",
  "login/forgot/actions.ts": "signed out by definition: asks for a reset email",
  "immunizations/new/actions.ts": "session client and the record_immunizations_fanout RPC, so RLS on immunization_records decides and a refusal is 42501 (databaseFailure)",
  "maintenance/actions.ts": "session client only: RLS on maintenance and maintenance_assignees (maintenance.jobs, .progress, .delete) decides; a refusal is 42501 or an empty result, both worded",
  "residents/new/actions.ts": "session client and record_intake (security invoker): residents_insert_perm asks resident.register, and the page is requirePermission('resident.register')",
  "residents/[id]/hospital/actions.ts": "session client through lib/placements, no service role; RLS on the placement tables decides",
  "residents/[id]/hospital/return/actions.ts": "session client through lib/placements, no service role; RLS on the placement tables decides",
  "residents/[id]/move/actions.ts": "session client through lib/placements, no service role; RLS on the placement tables decides",
  "residents/[id]/rehome/actions.ts": "session client through lib/placements, no service role; RLS on the placement tables decides",
  "residents/[id]/rehome/return/actions.ts": "session client through lib/placements, no service role; RLS on the placement tables decides",
  "residents/[id]/microchip/actions.ts": "set_resident_microchip RPC; the function and RLS on residents decide",
};
{
  const read = (f) => stripComments(readFileSync(f, "utf8"));
  const serverFiles = walk(appDir).filter((f) => /\.tsx?$/.test(f) && /^\s*["']use server["']/m.test(readFileSync(f, "utf8")));
  const rel = (f) => f.slice(appDir.length + 1).replaceAll("\\", "/");
  eq(
    'G every "use server" file under src/app names an activity or an admin check, or is in NO_ACTIVITY',
    serverFiles.filter((f) => !GUARD.test(read(f)) && !(rel(f) in NO_ACTIVITY)).map(rel),
    [],
  );
  eq("G NO_ACTIVITY has no stale entry", Object.keys(NO_ACTIVITY).filter((p) => !serverFiles.some((f) => rel(f) === p)), []);
  eq("G every NO_ACTIVITY entry gives a reason", Object.entries(NO_ACTIVITY).filter(([, w]) => w.length < 30).map(([p]) => p), []);
  eq(
    "G a service-role writer carries its own admin check",
    serverFiles.filter((f) => /createAdminClient\(/.test(read(f)) && !ADMIN_CHECK.test(read(f)) && rel(f) !== "account/password/actions.ts" && rel(f) !== "adopter-update/actions.ts" && rel(f) !== "platform/enquire/actions.ts" && rel(f) !== "adopt/update/actions.ts").map(rel),
    [],
  );
  console.log(`G ${serverFiles.length} server-action files: ${serverFiles.length - Object.keys(NO_ACTIVITY).length} name a guard, ${Object.keys(NO_ACTIVITY).length} listed with a reason`);
}

console.log(fails ? `\n${fails} FAILED` : "\nall ok");
process.exitCode = fails ? 1 : 0;
