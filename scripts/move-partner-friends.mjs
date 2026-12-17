// Move a Shelter Friend whose subject is a SUPPLIER that sells the shelter nothing to a Partner CONTACT (#frpar).
//
//   dry run:  node scripts/move-partner-friends.mjs --env production
//   apply it: node scripts/move-partner-friends.mjs --env production --apply
//
// WHY: the Partner contact type (0333) exists for a business that helps the shelter without selling it anything -
// a sponsor, a dog sitter who discounts for adopted animals. Three such organisations were filed as suppliers,
// which puts non-suppliers in a list the shelter reports spend from, and makes shelter_friends.supplier_id (which
// CASCADES) a hazard when suppliers are cleared. Lutan, 2026-12-12.
//
// WHAT IT KEEPS: shelter_friends holds the blurb, logo, discount note, sort order, published flag and the Thai
// translations, keyed on the FRIEND's own id. Repointing the same row - set contact_id, null supplier_id, which
// the table's "exactly one subject" check demands in one statement - keeps every one of them. The friend never
// stops being published and its translations are untouched.
//
// WHAT IT REFUSES: any supplier-subject friend whose supplier has a branch, a bill account or a bill. Those are
// real suppliers that also happen to be Friends, which 0336 allows on purpose, and they stay exactly as they are.
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";

async function main() {
const argv = process.argv.slice(2);
const apply = argv.includes("--apply");
const i = argv.indexOf("--env");
const envName = i >= 0 ? argv[i + 1] : "test";
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

const env = loadEnv(envName);
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
if (!shelter) throw new Error(`no shelter id for ${envName} (SHELTER_ID / DEV_SHELTER_ID).`);

const query = async (sql) => {
  const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`database: ${t.slice(0, 400)}`);
  return t ? JSON.parse(t) : [];
};

const COLS = ["name", "phone", "email", "line_id", "messenger_id", "whatsapp", "address", "map_url", "notes"];
const S = `shelter_id = ${q(shelter)}`;

const rows = await query(`
  select f.id as friend_id, f.published, s.id as supplier_id, ${COLS.map((c) => `s.${c}`).join(", ")},
         (select count(*) from supplier_locations l where l.supplier_id = s.id) as branches,
         (select count(*) from bill_accounts a where a.supplier_location_id in
            (select id from supplier_locations l where l.supplier_id = s.id)) as accounts
    from shelter_friends f join suppliers s on s.id = f.supplier_id
   where f.${S} and s.archived_at is null
   order by s.name`);

if (!rows.length) {
  console.log(`No supplier-subject Shelter Friends on ${envName}. Nothing to do.`);
  return exitWith(0);
}

const movable = rows.filter((r) => Number(r.branches) === 0 && Number(r.accounts) === 0);
const kept = rows.filter((r) => !movable.includes(r));

console.log(`${envName}: ${rows.length} supplier-subject Shelter Friend(s).\n`);
for (const r of movable) console.log(`  MOVE  ${r.name}${r.published ? " (published)" : ""} — no branches, no bill accounts`);
for (const r of kept) console.log(`  KEEP  ${r.name} — ${r.branches} branch(es), ${r.accounts} bill account(s): a real supplier, left alone`);

if (!movable.length) return exitWith(0);

const statements = ["begin;"];
for (const r of movable) {
  statements.push(
    `with made as (insert into contacts (shelter_id, type, ${COLS.join(", ")}) values (${q(shelter)}, 'Partner', ${COLS.map((c) => q(r[c])).join(", ")}) returning id)` +
      ` update shelter_friends set contact_id = (select id from made), supplier_id = null where id = ${q(r.friend_id)};`,
  );
  statements.push(`delete from suppliers where id = ${q(r.supplier_id)} and ${S};`);
}
statements.push("commit;");

console.log(`\n--- the ${statements.length - 2} statement(s) this would run ---`);
for (const s of statements.slice(1, -1)) console.log(s.length > 200 ? s.slice(0, 200) + " …" : s);

// Every column of shelter_friends EXCEPT the two subject columns must come through the move untouched. Read them
// first, read them again afterwards, and compare field by field - the profile is the thing being protected, so it
// is proven rather than asserted.
const ids = movable.map((r) => q(r.friend_id)).join(", ");
const profile = () =>
  query(`select f.*, (select count(*) from translations t where t.table_name = 'shelter_friends' and t.row_id = f.id) as translations
           from shelter_friends f where f.id in (${ids}) order by f.id`);
const before = await profile();

if (!apply) {
  console.log(`\nDry run: nothing written. Add --apply to run it.`);
} else {
  await query(statements.join("\n"));
  const after = await profile();
  const skip = new Set(["contact_id", "supplier_id", "updated_at", "updated_by"]);
  const changed = [];
  for (const b of before) {
    const a = after.find((x) => x.id === b.id);
    if (!a) { changed.push(`${b.id}: the friend row is GONE`); continue; }
    for (const k of Object.keys(b)) {
      if (!skip.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed.push(`${b.id}: ${k} ${JSON.stringify(b[k])} -> ${JSON.stringify(a[k])}`);
    }
  }
  const counts = await query(`
    select (select count(*) from shelter_friends where ${S} and supplier_id is not null) as supplier_subject,
           (select count(*) from shelter_friends where ${S} and contact_id is not null) as contact_subject,
           (select count(*) from shelter_friends where ${S} and published) as published,
           (select count(*) from contacts where ${S} and type = 'Partner' and archived_at is null) as partners,
           (select count(*) from suppliers where ${S} and archived_at is null) as suppliers`);
  console.log(`\nApplied. Read back: ${JSON.stringify(counts[0])}`);
  console.log(changed.length
    ? `\nPROFILE CHANGED - read these before doing anything else:\n  ${changed.join("\n  ")}`
    : `\nEvery Shelter Friend profile came through unchanged: ${before.length} row(s), every column but the subject identical, translations still attached.`);
}
return exitWith(0);
}

await main();

