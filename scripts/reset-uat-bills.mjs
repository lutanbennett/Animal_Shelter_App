// Put UAT back to where a bills load can be rehearsed again: remove ONE loader run's bills (bills,
// their meter readings and the accounts only they used),
// and make UAT's suppliers and branches mirror production's (#blimp).
//   1. export (SELECTs only):  node scripts/reset-uat-bills.mjs --export <file.json> --env production
//   2. dry run (the default):  node scripts/reset-uat-bills.mjs --env uat --added-by <uuid> --on <yyyy-mm-dd> [--from <file.json>]
//   3. the same with --apply
// Never writes to anything but UAT. Scoped by who added the bills and on which day, so a bill typed by hand survives, and so does its
// account. Suppliers are matched BY NAME and keep their ids (shelter_friends cascades on delete, so delete-and-recreate would take the
// friends with it); one production lacks is removed only if nothing points at it, otherwise the run refuses. Without --from, suppliers are
// left alone. With --replace (beside --from) EVERY UAT supplier and branch is removed and production's are created afresh, with new ids;
// the same refusal applies to anything pointing at any of them. One transaction, recorded by the tables' audit triggers. Needs SHELTER_ID. Prints counts only, never a name or amount.
import { readFileSync, writeFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, resolveShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const apply = argv.includes("--apply");
const SUP = ["name", "phone", "email", "line_id", "messenger_id", "whatsapp", "address", "map_url", "notes", "archived_at", "archive_reason", "delivery_method"];
const LOC = ["name", "branch_code", "suburb", "address", "map_url", "phone", "notes", "archived_at", "archive_reason"];
const key = (s) => String(s ?? "").trim().toLowerCase();
const locKey = (supplier, l) => `${key(supplier)}|${l.branch_code ? "#" + key(l.branch_code) : key(l.name)}`;
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

async function main() {
  const env = loadEnv(envName);
  const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
  if (wrong) throw new Error(wrong);
  const out = flag("--export");
  if (!out && envName !== "uat") throw new Error("Only UAT can be reset. Use --env uat (or --export to read another).");
  if (out && apply) throw new Error("--export only reads; it takes no --apply.");
  await resolveShelter(env, envName);
  const shelter = scriptShelterId(env, envName);
  if (!shelter) throw new Error("no shelter id for this environment (DEV_SHELTER_ID / SHELTER_ID).");
  const query = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }) });
    const t = await r.text();
    if (!r.ok) throw new Error(`database: ${t.slice(0, 300)}`);
    return t ? JSON.parse(t) : [];
  };
  const S = `shelter_id = ${q(shelter)}`;
  const read = async () => ({
    suppliers: await query(`select id, ${SUP.join(", ")} from suppliers where ${S}`),
    locations: await query(`select id, supplier_id, ${LOC.join(", ")} from supplier_locations where ${S}`),
    accounts: (await query(`select count(*)::int as c from bill_accounts where ${S}`))[0].c,
    kinds: (await query(`select coalesce(p.label || ' > ', '') || k.label as k from bill_kinds k left join bill_kinds p on p.id = k.parent_id where k.${S} and k.archived_at is null order by 1`)).map((r) => r.k),
  });
  const here = await read();
  if (out) {
    writeFileSync(out, JSON.stringify(here, null, 1));
    console.log(`exported ${here.suppliers.length} suppliers, ${here.locations.length} branches, ${here.kinds.length} live kinds, ${here.accounts} bill accounts (counted, not copied) from ${envName}`);
    return;
  }

  const by = flag("--added-by");
  const on = flag("--on");
  if (!/^[0-9a-f-]{36}$/i.test(by ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(on ?? "")) throw new Error("--added-by <uuid> and --on <yyyy-mm-dd> are required.");
  const run = `${S} and added_by = ${q(by)} and created_at::date = ${q(on)}`;
  const newRun = `select id from bills where ${run}`;
  const newLines = `select id from bill_lines where bill_id in (${newRun})`;
  const accounts = `select a.id from bill_accounts a where a.${S}
    and exists (select 1 from bill_lines l where l.account_id = a.id and l.id in (${newLines}))
    and not exists (select 1 from bill_lines l where l.account_id = a.id and l.id not in (${newLines}))
    and not exists (select 1 from bills_inbox b where b.account_id = a.id)
    and not exists (select 1 from stock_deliveries b where b.account_id = a.id)
    and not exists (select 1 from meter_readings b where b.account_id = a.id and (b.bill_line_id is null or b.bill_line_id not in (${newLines})))`;
  const [n] = await query(`select (select count(*) from bills where ${run})::int as bills, (select count(*) from bills where ${S})::int as all_bills, (select count(*) from (${accounts}) x)::int as accounts, (select count(*) from bill_accounts where ${S})::int as all_accounts`);
  console.log(`bills: ${n.bills} of ${n.all_bills} are this run and would be deleted, with their lines and readings`);
  console.log(`bill accounts: ${n.accounts} of ${n.all_accounts} are used only by them and would be deleted`);
  const accountIds = (await query(accounts)).map((r) => r.id);

  const statements = [];
  if (accountIds.length || n.bills) {
    // The accounts' ids are read first: once the bills are gone, nothing says which accounts were theirs.
    statements.push(`delete from meter_readings where bill_line_id in (${newLines});`);
    statements.push(`delete from bills where ${run};`);
    if (accountIds.length) statements.push(`delete from bill_accounts where ${S} and id in (${accountIds.map(q).join(", ")});`);
  }

  const from = flag("--from");
  if (from) {
    const src = JSON.parse(readFileSync(from, "utf8"));
    const onlyHere = here.kinds.filter((k) => !src.kinds.includes(k));
    const onlyThere = src.kinds.filter((k) => !here.kinds.includes(k));
    console.log(`bill kinds (compared, never copied): ${onlyHere.length} only on UAT ${JSON.stringify(onlyHere)}, ${onlyThere.length} only in the export ${JSON.stringify(onlyThere)}`);

    // Accounts are counted, never copied (#blimp t63): production held none on 2026-12-22 and the loader makes its own. Say so loudly the day that stops being true.
    if (src.accounts === undefined) console.log("bill accounts: the export predates the count; re-export to compare");
    else if (src.accounts > 0) console.log(`bill accounts: WARNING production holds ${src.accounts}, UAT ${here.accounts}; accounts are NOT mirrored by this script, so UAT will differ. Add a mirror (#blimp t63).`);
    else console.log(`bill accounts: production holds 0 (UAT ${here.accounts}); nothing to mirror`);

    const mine = new Map(here.suppliers.map((s) => [key(s.name), s]));
    const theirs = new Map(src.suppliers.map((s) => [key(s.name), s]));
    const nameOf = (list) => new Map(list.map((s) => [s.id, s.name]));
    const mineName = nameOf(here.suppliers);
    const theirName = nameOf(src.suppliers);
    const myLocs = new Map(here.locations.map((l) => [locKey(mineName.get(l.supplier_id), l), l]));
    const theirLocs = new Map(src.locations.map((l) => [locKey(theirName.get(l.supplier_id), l), l]));
    const extraSup = [...mine].filter(([k]) => !theirs.has(k)).map(([, s]) => s.id);
    const extraLoc = [...myLocs].filter(([k]) => !theirLocs.has(k)).map(([, l]) => l.id);

    if (argv.includes("--replace")) {
      extraSup.splice(0, extraSup.length, ...here.suppliers.map((s) => s.id));
      extraLoc.splice(0, extraLoc.length, ...here.locations.map((l) => l.id));
      mine.clear();
      myLocs.clear();
    }
    const gone = accountIds.length ? `and id not in (${accountIds.map(q).join(", ")})` : "";
    const list = (ids) => ids.map(q).join(", ");
    const held = [];
    if (extraSup.length) for (const t of ["bills", "shelter_friends", "stock_receipts", "stock_deliveries", "merch_products", "merch_supplier_emails", "merch_order_parts"]) {
      const spare = t === "bills" ? ` and id not in (${newRun})` : "";
      const [{ c }] = await query(`select count(*)::int as c from ${t} where supplier_id in (${list(extraSup)})${spare}`);
      if (c) held.push(`${c} ${t} row(s) point at a supplier the export lacks`);
    }
    if (extraLoc.length) {
      const [{ c }] = await query(`select count(*)::int as c from bill_accounts where supplier_location_id in (${list(extraLoc)}) ${gone}`);
      if (c) held.push(`${c} surviving bill account(s) sit on a branch the export lacks`);
    }
    const addSup = [...theirs].filter(([k]) => !mine.has(k)).length;
    const addLoc = [...theirLocs].filter(([k]) => !myLocs.has(k)).length;
    console.log(`suppliers: ${theirs.size - addSup} updated in place, ${addSup} added, ${extraSup.length} removed; branches: ${theirLocs.size - addLoc} updated, ${addLoc} added, ${extraLoc.length} removed`);
    if (held.length) throw new Error(`refusing: ${held.join("; ")}. Nothing was changed.`);

    if (extraLoc.length) statements.push(`delete from supplier_locations where ${S} and id in (${list(extraLoc)});`);
    if (extraSup.length) statements.push(`delete from suppliers where ${S} and id in (${list(extraSup)});`);
    for (const [k, s] of theirs) {
      const have = mine.get(k);
      if (have) statements.push(`update suppliers set ${SUP.map((c) => `${c} = ${q(s[c])}`).join(", ")} where id = ${q(have.id)};`);
      else statements.push(`insert into suppliers (shelter_id, ${SUP.join(", ")}) values (${q(shelter)}, ${SUP.map((c) => q(s[c])).join(", ")});`);
    }
    for (const [k, l] of theirLocs) {
      const have = myLocs.get(k);
      const owner = `(select id from suppliers where ${S} and lower(btrim(name)) = ${q(key(theirName.get(l.supplier_id)))})`;
      if (have) statements.push(`update supplier_locations set ${LOC.map((c) => `${c} = ${q(l[c])}`).join(", ")} where id = ${q(have.id)};`);
      else statements.push(`insert into supplier_locations (shelter_id, supplier_id, ${LOC.join(", ")}) values (${q(shelter)}, ${owner}, ${LOC.map((c) => q(l[c])).join(", ")});`);
    }
  } else console.log("suppliers: left alone (no --from)");

  if (apply && statements.length) await query(["begin;", `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`, ...statements, "commit;"].join("\n"));
  console.log(apply ? "applied to UAT" : "dry run: nothing written");
}

await main().then(() => exitWith(0), async (e) => {
  console.error(e.message);
  await exitWith(1);
});
