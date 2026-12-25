// exit-ok: every child process is a *Sync call and nothing opens a socket, so no handle is open at process.exit
// The tenancy catalogue gate WHERE A MIGRATION IS WRITTEN (#tnc41; docs/decisions/2026-11-26-tenancy-catalogue-gate.md).
//
// A migration this branch adds that creates a view, an API-executable security definer function or an RLS table in public must,
// in the same file, give it an owner (`owner to rls_definer`, or security_invoker for a view; `create policy definer_all` for a
// table) or carry an ALLOWED entry with its reason in scripts/lib/tenancy-catalogue.mjs. A view an earlier file created is held to
// the same when it is replaced or recreated (#vwown, from 0504 on). Reads SQL text only: no token, no database, so it runs on every
// pull request. FAILS the build.
//
//   node scripts/check-tenancy-migrations.mjs                 # files on HEAD not on origin/main
//   node scripts/check-tenancy-migrations.mjs --base <ref>
//   node scripts/check-tenancy-migrations.mjs <file.sql> ... # these files, as if new (earlier-numbered files count as existing)
//
// What it cannot see, and the nightly (check-tenancy-catalogue.mjs --strict) still covers: a `create or replace` of a function or table
// an earlier file created (its owner is in the database, not the text); grants made outside the file; objects made in a DO block or by
// dynamic SQL; a database whose owner was changed by hand.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { MIGRATIONS_DIR, MIGRATION_NAME, parseLsTree } from "./lib/migrations.mjs";
import { ALLOWED } from "./lib/tenancy-catalogue.mjs";
import { lintMigration, definedKeys } from "./lib/tenancy-migration-lint.mjs";

const TAG = "tenancy migrations";
// Files before this were applied under the old rule and an applied file is never edited, so an old --base must not fail on them.
const REPLACED_VIEWS_FROM = 504;
// Rule 4 (#shrec) is judged from 0392, where per-shelter policies began; older tables got their shelter_id from a later file, which text cannot join.
const SHARED_FROM = 392;
// A function dropped and created again is judged from here (#tndrp: `create or replace` keeps the owner, a drop loses it). 0634 lost
// record_intake()'s owner (0638 repaired it); earlier files were applied under the old rule. A sweep of 0082-0634 also found
// 0608 label_translations_for and 0621 product_admin_clear_uat_refresh_history: reported on the PR, not failed.
const DROPPED_FUNCTIONS_FROM = 635;
const args = process.argv.slice(2);
const bi = args.indexOf("--base");
const base = bi >= 0 ? args[bi + 1] : "origin/main";
const given = args.filter((a, i) => a.endsWith(".sql") && !(bi >= 0 && i === bi + 1));
const git = (a) => {
  const r = spawnSync("git", a, { encoding: "utf8" });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim() };
};

const all = readdirSync(MIGRATIONS_DIR).filter((n) => MIGRATION_NAME.test(n)).sort();
let fresh;
if (given.length) {
  fresh = given.map((p) => p.replace(/\\/g, "/").split("/").pop());
} else {
  if (!git(["rev-parse", "--verify", "--quiet", `${base}^{commit}`]).ok) {
    console.error(`${TAG}: ${base} does not exist here (git fetch origin main)`);
    process.exit(2);
  }
  const onBase = parseLsTree(git(["ls-tree", base, `${MIGRATIONS_DIR}/`]).out);
  fresh = all.filter((n) => !onBase.has(n));
}
const freshSet = new Set(fresh);
const firstFresh = fresh.slice().sort()[0];
const existing = new Set();
for (const n of all) {
  if (freshSet.has(n) || (given.length && n >= firstFresh)) continue;
  for (const k of definedKeys(readFileSync(`${MIGRATIONS_DIR}/${n}`, "utf8"))) existing.add(k);
}

const shared = new Set(Object.keys(JSON.parse(readFileSync("docs/tenancy-shared-tables-registry.json", "utf8")).tables));
const bad = [];
for (const n of fresh) {
  const { findings, allowedHit } = lintMigration(readFileSync(`${MIGRATIONS_DIR}/${n}`, "utf8"), {
    existing,
    allowed: ALLOWED,
    shared: Number(n.slice(0, 4)) >= SHARED_FROM ? shared : null,
    judgeReplacedViews: Number(n.slice(0, 4)) >= REPLACED_VIEWS_FROM,
    judgeDroppedFunctions: Number(n.slice(0, 4)) >= DROPPED_FUNCTIONS_FROM,
  });
  for (const a of allowedHit) console.log(`${TAG}: allowed  ${n}: ${a.object}`);
  for (const f of findings) bad.push({ n, ...f });
}
if (!bad.length) {
  console.log(`${TAG}: ok — ${fresh.length} new migration file(s), every new or replaced view, new API definer function and new RLS table has an owner or an entry`);
  process.exit(0);
}
const HOW = {
  1: "alter view <name> owner to rls_definer;  (or create it with security_invoker = true)",
  2: "alter function <name>(<args>) owner to rls_definer;  (or revoke execute from public, anon, authenticated)",
  4: "give the table a shelter_id column, or record it in docs/tenancy-shared-tables-registry.json (tables + exportTreatment) with its reason after reading its grants and policies",
  3: "create policy definer_all on <table> for all to rls_definer using (true) with check (true);",
};
console.error(
  `${TAG}: an object has no owner and no catalogue entry:\n` +
    bad
      .map((b) => {
        const why = b.replaced ? "  (replaces an existing view: say it again, the database's owner is not in the text)" : "";
        return `  - ${b.n}: rule ${b.rule}  ${b.object}${why}\n      fix in the file: ${HOW[b.rule]}`;
      })
      .join("\n") +
    `\n  If it must stay as it is (it reads auth.users, say), add it to ALLOWED in scripts/lib/tenancy-catalogue.mjs with the reason in\n` +
    `  checkable terms. Why: on Supabase postgres has BYPASSRLS, so an object it owns skips every tenant policy.`,
);
process.exit(1);
