// FOR --sample THE NORMAL ROUTE IS NOW THE PLATFORM CONSOLE (0485, docs/decisions/2026-12-05-trial-sample-wipe-press.md); here it is the fallback.
// --all-but-sample STAYS A SCRIPT ON PURPOSE: the route we want is retire-and-replace, already a console press (retireTrialShelter),
// and a button that empties a shelter should not exist to serve the other one (docs/decisions/2026-12-07-reuse-wipe-stays-a-script.md).
//
// The two trial wipes (#sndpt; docs/decisions/2026-11-29-trial-shelters-wipes.md). Both read ONE list, trial_sample_rows,
// in opposite directions:
//
//   --sample          the shelter is KEEPING the site: delete exactly the recorded sample content; their own records stay.
//   --all-but-sample  the sandpit is being REUSED: delete every content row in the shelter that is NOT recorded as sample.
//
//   node scripts/trial-wipe.mjs --env test --shelter trial-1 --sample
//       dry run: names every row it would delete, runs the whole delete inside a transaction and rolls it back, and prints
//       the exact count an --apply must be given
//   node scripts/trial-wipe.mjs --env test --shelter trial-1 --sample --apply --confirm 51 --export-dir C:\Temp\trial-1
//       exports the shelter first (scripts/shelter-export.mjs, age-encrypted; refuses to go on if that fails), then runs the
//       same transaction and commits ONLY if it removes exactly --confirm rows; any other count rolls the whole thing back
//
// REFUSES, before anything is written: `lanna` and any key not shaped trial-<x> (by NAME, before an environment is loaded);
// a shelter not flagged is_trial; a shelter with no recorded sample (nothing would tell ours from theirs); any row that is
// not being deleted but points at one that is with a NO ACTION / RESTRICT key (the delete would stop half-way, so it is named
// and nothing runs); --apply without --confirm and --export-dir.
//
// THE KEEP-AND-CLEAR LINE (scripts/lib/keep-and-clear.mjs, the one reset-test-data.mjs draws): only CONTENT goes. Reference
// and physical rows (zones, enclosures, medication, diets, clinics, roles, logins' roles) are KEPT by both wipes. The sample
// ones are listed so the shelter can rename or remove them; a real animal may be housed in a sample enclosure by now.
// Never touched either (scripts/lib/trial-shelter.mjs, NEVER_WIPED): the shelter's addresses, its Drive/calendar wiring (EXCEPT
// that --all-but-sample disconnects it: answer (b), 2026-11-30, see step 3b),
// the registry, and audit_log, which is append-only by trigger and whose guard these scripts never switch off.
// Files in Google Drive are not touched: a kept shelter's files stay reachable.
import { spawnSync } from "node:child_process";
import { parseEnvArg } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { settleShelterRef, shelterRefKind } from "./lib/shelter-ref.mjs";
import { connect, findTrialShelter, ident, keyExpr, lit, readCatalogue, refuseKey } from "./lib/trial-shelter.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const val = (f) => { const i = rest.indexOf(f); return i < 0 ? null : rest[i + 1]; };
const apply = rest.includes("--apply");
const modes = ["--sample", "--all-but-sample"].filter((m) => rest.includes(m));
const stop = (m, c = 2) => { console.error(m); return c; };

async function main() {
  if (!process.argv.includes("--env")) return stop("Name the environment: --env test|uat|production.");
  const given = val("--shelter");
  const bare = given && shelterRefKind(given) === "key";
  if (!given || bare) { const refused = refuseKey(given); if (refused) return stop(refused, 1); }
  if (modes.length !== 1) return stop("Say which wipe, exactly one: --sample (they keep the site) or --all-but-sample (reuse the sandpit).");
  const mode = modes[0];
  const confirm = val("--confirm");
  const exportDir = val("--export-dir");
  if (apply && (!/^\d+$/.test(confirm ?? "") || !exportDir)) {
    return stop("--apply needs --confirm <the count the dry run printed> and --export-dir <a folder outside the repo>.");
  }

  const { ref, q } = connect(envName);
  let key = given;
  if (!bare) {
    const s = await settleShelterRef({ q, ref: given, apply, confirm: val("--confirm-shelter") });
    if (s.error) return stop(s.error, s.code);
    key = s.shelter.key;
    const refused = refuseKey(key);
    if (refused) return stop(refused, 1);
  }
  const title = mode === "--sample" ? "WIPE THE SAMPLE DATA (the shelter keeps the site)" : "WIPE EVERYTHING BUT THE SAMPLE (reuse the sandpit)";
  console.log(`${title}\n${apply ? "APPLY" : "Dry run (rolls back)"} on ${envName} (project ${ref}), shelter "${key}".`);
  const found = await findTrialShelter(q, key);
  if (found.error) return stop(found.error, 1);
  const S = found.shelter.id;
  const sid = lit(S);
  console.log(`Shelter ${found.shelter.name} (${S}); trial ends ${found.shelter.trial_ends_at ?? "not set"}.\n`);

  const reg = await q(`select table_name t, count(*)::int n from public.trial_sample_rows where shelter_id = ${sid} group by 1`);
  if (!reg.length) return stop(`REFUSED: "${key}" has no recorded sample rows, so nothing tells the sample from the shelter's own records.`, 1);

  const cat = await readCatalogue(q);
  const content = [...cat.tables.values()].filter((t) => t.kind === "content");
  const inReg = (t, alias = "x") =>
    `${keyExpr(t, alias)} in (select r.row_id from public.trial_sample_rows r where r.shelter_id = ${sid} and r.table_name = ${lit(t.name)})`;
  // The doomed rows of one content table, as a predicate on alias x. Always scoped by the shelter's id first.
  const doomed = (t, alias = "x") => {
    const scoped = `${alias}.shelter_id = ${sid}`;
    if (!t.pk?.length) return mode === "--sample" ? "false" : scoped; // no-PK tables hold no sample (the seeder asserts it)
    return mode === "--sample" ? `${scoped} and ${inReg(t, alias)}` : `${scoped} and not ${inReg(t, alias)}`;
  };
  const doomedOf = new Map(content.map((t) => [t.name, t]));

  // 1. NAME EVERY ROW.
  const counts = (await q(content.map((t) => `select ${lit(t.name)} t, count(*)::int n from public.${t.name} x where ${doomed(t)}`).join(" union all ")))
    .filter((r) => r.n > 0);
  let named = 0;
  console.log("WILL BE DELETED (every row, by table):");
  for (const { t } of counts) {
    const T = doomedOf.get(t);
    const label = summary(T);
    const rows = await q(`select ${T.pk?.length ? keyExpr(T) : "x.ctid::text"} k, ${label} l from public.${t} x where ${doomed(T)} order by 1`);
    console.log(`  ${t} (${rows.length})`);
    for (const r of rows) console.log(`      ${r.k}${r.l ? `  ${r.l}` : ""}`);
    named += rows.length;
  }
  if (!named) console.log("  nothing");

  // 2. ROWS THAT STAY BUT POINT AT A ROW THAT GOES.
  const blocking = [], losing = [], cascading = [];
  for (const fk of cat.fks) {
    const P = doomedOf.get(fk.parent);
    if (!P || !counts.some((c) => c.t === fk.parent)) continue;
    const C = cat.tables.get(fk.child);
    const on = fk.ccols.map((c, i) => `c.${ident(c)} = p.${ident(fk.pcols[i])}`).join(" and ");
    const childGoes = C && C.kind === "content" ? doomed(C, "c") : "false";
    const [{ n }] = await q(`select count(*)::int n from public.${fk.child} c join public.${fk.parent} p on ${on} where ${doomed(P, "p")} and not (${childGoes})`);
    if (!n) continue;
    let line = `${fk.child}.${fk.ccols.join(",")} -> ${fk.parent}: ${n}`;
    if (fk.action === "a" || fk.action === "r") {
      const rows = await q(`select ${summary(C ?? { label: null }, "c")} l from public.${fk.child} c join public.${fk.parent} p on ${on} where ${doomed(P, "p")} and not (${childGoes}) order by 1 limit 50`);
      line += rows.map((r) => `
      ${r.l}`).join("");
    }
    (fk.action === "c" ? cascading : fk.action === "a" || fk.action === "r" ? blocking : losing).push(line);
  }
  if (cascading.length) { console.log("\nALSO GOES, because it hangs off a row that goes (ON DELETE CASCADE; counted in the total below):"); cascading.forEach((l) => console.log(`  ${l}`)); }
  if (losing.length) { console.log("\nSTAYS BUT LOSES ITS LINK (ON DELETE SET NULL):"); losing.forEach((l) => console.log(`  ${l}`)); }
  if (blocking.length) {
    console.log("\nREFUSED: these rows stay but point at a row that goes, and the database would stop the wipe half-way:");
    blocking.forEach((l) => console.log(`  ${l}`));
    console.log("Correct or remove those rows on the shelter first (or tell me which way they belong), then run it again.");
    return 1;
  }

  // 3. WHAT STAYS, AND WHAT A PERSON SHOULD LOOK AT.
  if (mode === "--sample") {
    const keptSample = [];
    for (const r of reg) {
      const T = cat.tables.get(r.t);
      if (!T || T.kind === "content") continue;
      const rows = await q(`select ${T.label ? `x.${ident(T.label)}::text` : keyExpr(T)} l from public.${r.t} x where x.shelter_id = ${sid} and ${inReg(T)} order by 1`);
      for (const x of rows) keptSample.push(`${r.t}: ${x.l}`);
    }
    if (keptSample.length) {
      console.log("\nSAMPLE SETUP KEPT (reference and physical rows stay; rename or remove them on the shelter once nothing real uses them):");
      keptSample.forEach((l) => console.log(`  ${l}`));
    }
  } else {
    const access = await q(`select u.email::text e, r.name rn from public.user_roles ur join public.roles r on r.id = ur.role_id
      join auth.users u on u.id = ur.user_id where r.shelter_id = ${sid} order by 1`);
    console.log("\nSTILL HOLD A ROLE IN THIS SHELTER (not removed by this wipe; remove the last customer on the console before handing it over):");
    if (!access.length) console.log("  nobody");
    access.forEach((a) => console.log(`  ${a.e}  (${a.rn})`));
    const keptOwn = await q(`select 'zones' t, x.name l from public.zones x where x.shelter_id = ${sid} and not ${inReg(cat.tables.get("zones"))}
      union all select 'enclosures', x.name from public.enclosures x where x.shelter_id = ${sid} and not ${inReg(cat.tables.get("enclosures"))} order by 1, 2`);
    if (keptOwn.length) {
      console.log("\nTHE LAST CUSTOMER'S OWN ZONES AND ENCLOSURES (kept, on the keep side of the line; remove them on the console if unwanted):");
      keptOwn.forEach((r) => console.log(`  ${r.t}: ${r.l}`));
    }
  }
  const [{ n: audits }] = await q(`select count(*)::int n from public.audit_log where shelter_id = ${sid}`);
  console.log(`\naudit_log: ${audits} row(s) for this shelter, kept (append-only; this wipe never switches that guard off).`);

  // 3b. THE REUSE WIPE DISCONNECTS THE DRIVE AND CALENDAR (Lutan, 2026-11-30, answer (b)). The wiring points at the LAST customer's
  // own Google account, so a reused sandpit would upload the next customer's photos into it. Cleared: the shelter's
  // shelter_drive_credentials and shelter_calendar_credentials rows and shelters.drive_root_folder_id, so the next Admin presses
  // Connect and gets a folder in their own account. Nothing in their Drive or calendar is touched: their files stay theirs.
  // The keeping wipe (--sample) leaves all of it, because a shelter that stays must keep its files reachable.
  const disconnect = mode === "--all-but-sample";
  if (disconnect) {
    const [w] = await q(`select (select drive_account_email from public.shelter_drive_credentials where shelter_id = ${sid}) drive,
      (select calendar_account_email from public.shelter_calendar_credentials where shelter_id = ${sid}) cal,
      (select drive_root_folder_id from public.shelters where id = ${sid}) folder,
      exists (select 1 from public.shelter_drive_credentials where shelter_id = ${sid}) has_drive,
      exists (select 1 from public.shelter_calendar_credentials where shelter_id = ${sid}) has_cal`);
    console.log("\nDISCONNECTED (the wiring only; nothing in their Google account is touched):");
    console.log(`  Drive:    ${w.has_drive ? `connected to ${w.drive ?? "an account with no recorded email"}, folder ${w.folder ?? "none recorded"} — cleared` : w.folder ? `folder ${w.folder} recorded, no credentials — cleared` : "not connected"}`);
    console.log(`  Calendar: ${w.has_cal ? `connected to ${w.cal ?? "an account with no recorded email"} — cleared` : "not connected"}`);
  }

  // 4. RUN IT, inside one transaction: delete children before parents, measure, and commit only on the confirmed count.
  const order = topo(content.map((t) => t.name).filter((t) => counts.some((c) => c.t === t)), cat.fks);
  const scopedTables = [...cat.tables.values()].filter((t) => t.kind === "content").map((t) => t.name);
  const countSql = (label) => `select ${lit(label)} k, ${scopedTables.map((t) => `(select count(*) from public.${t} where shelter_id = ${sid})::int as ${t}`).join(", ")}`;
  const expect = apply ? Number(confirm) : null;
  const work = [
    "begin;",
    `select set_config('request.headers', json_build_object('x-shelter-id', ${sid})::text, true);`,
    `create temp table _trial_before on commit drop as ${countSql("before")};`,
    ...order.map((t) => `delete from public.${t} x where ${doomed(doomedOf.get(t))};`),
    `create temp table _trial_after on commit drop as ${countSql("after")};`,
    `create temp table _trial_delta on commit drop as select ${scopedTables.map((t) => `(b.${t} - a.${t})`).join(" + ")} as removed from _trial_before b, _trial_after a;`,
    ...(expect === null ? [] : [`do $$ begin if (select removed from _trial_delta) <> ${expect} then raise exception 'removed % rows, not the confirmed ${expect}; nothing was changed', (select removed from _trial_delta); end if; end $$;`]),
    ...(disconnect
      ? [
          `delete from public.shelter_drive_credentials where shelter_id = ${sid};`,
          `delete from public.shelter_calendar_credentials where shelter_id = ${sid};`,
          `update public.shelters set drive_root_folder_id = null where id = ${sid};`,
        ]
      : []),
    ...(apply && mode === "--sample"
      ? [`delete from public.trial_sample_rows where shelter_id = ${sid} and table_name in (${content.map((t) => lit(t.name)).join(", ")});`]
      : []),
    `select (select removed from _trial_delta) as removed, ${scopedTables.map((t) => `b.${t} - a.${t} as ${t}`).join(", ")} from _trial_before b, _trial_after a;`,
    apply ? "commit;" : "rollback;",
  ].join("\n");

  if (apply) {
    console.log(`\nExporting "${key}" first, so this is recoverable (scripts/shelter-export.mjs) ...`);
    // --age-recipient is passed through for an environment with no BACKUP_AGE_RECIPIENT (test); the export is always encrypted.
    const recip = val("--age-recipient");
    const ex = spawnSync(process.execPath, ["scripts/shelter-export.mjs", "--env", envName, "--shelter", key, "--out", exportDir, ...(recip ? ["--age-recipient", recip] : [])], { stdio: "inherit" });
    if (ex.status !== 0) return stop(`REFUSED: the export did not finish (exit ${ex.status}), so nothing was deleted.`, 1);
  }

  let out;
  try {
    out = await q(work, false);
  } catch (e) {
    console.error(`\nThe ${apply ? "wipe" : "rehearsal"} stopped and rolled back; nothing changed:\n  ${e.message}`);
    return 1;
  }
  const last = Array.isArray(out) ? out[out.length - 1] : out;
  console.log(`\n${apply ? "REMOVED" : "Rehearsed (rolled back)"}, by table:`);
  for (const [t, n] of Object.entries(last ?? {})) if (t !== "removed" && n) console.log(`  ${String(n).padStart(5)}  ${t}`);
  console.log(`  ${String(last?.removed).padStart(5)}  in all (${named} named above${last?.removed !== named ? `; the rest hang off them by ON DELETE CASCADE` : ""})`);
  if (!apply) {
    console.log(`\nDry run: nothing changed. To do it, take the export and confirm the count:\n  node scripts/trial-wipe.mjs --env ${envName} --shelter ${key} ${mode} --apply --confirm ${last?.removed} --export-dir <folder outside the repo>`);
  } else {
    console.log("\nCommitted.");
  }
  return 0;
}

// A short readable line for one row: its name or title, else its columns minus the bookkeeping ones.
function summary(T, alias = "x") {
  if (T.label) return `${alias}.${ident(T.label)}::text`;
  return `left((to_jsonb(${alias}) - 'id' - 'shelter_id' - 'created_at' - 'created_by' - 'archived_at' - 'archived_by' - 'archive_reason')::text, 160)`;
}

// Children before parents, among the tables that lose rows. A cycle keeps its members at the end, in name order: the
// rehearsal finds out whether the database accepts that order before anything is committed.
function topo(names, fks) {
  const set = new Set(names);
  const parentsOf = new Map(names.map((n) => [n, new Set()]));
  for (const f of fks) if (set.has(f.child) && set.has(f.parent) && f.child !== f.parent) parentsOf.get(f.child).add(f.parent);
  const out = [];
  const left = new Set(names);
  while (left.size) {
    // a table may go now if no remaining table is its child
    const ready = [...left].filter((n) => ![...left].some((c) => c !== n && parentsOf.get(c).has(n))).sort();
    if (!ready.length) { out.push(...[...left].sort()); break; }
    for (const n of ready) { out.push(n); left.delete(n); }
  }
  return out;
}

const code = await main().catch((e) => { console.error(e.message ?? e); return 1; });
await exitWith(code);
