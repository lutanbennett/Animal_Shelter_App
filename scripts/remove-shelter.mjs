// Remove ONE shelter, named by its key. Read-only unless --apply is given.
// THE NORMAL ROUTE IS NOW THE PLATFORM CONSOLE: Close tab, on a closed shelter, Count then Remove (0488, docs/decisions/2026-12-05-remove-shelter-press.md).
// This script stays as the fallback, and is the one that reads production from a terminal.
//
//   node scripts/remove-shelter.mjs --env production test123                    dry run: counts every row that points at it
//   node scripts/remove-shelter.mjs --env production test123 --apply            deletes an INERT shelter's row
//   node scripts/remove-shelter.mjs --env production test123 --clear            dry run of clearing its rows first (rolled back)
//   node scripts/remove-shelter.mjs --env production test123 --clear --apply    deletes its rows AND the shelter, in ONE transaction
//
// WHAT "INERT" MEANS: no row, in ANY public table that carries shelter_id (the list is read from the catalogue
// each run, not hard-coded), points at the shelter, other than its own credentials rows (the two ON DELETE
// CASCADE tables, which are printed). Every other foreign key to shelters(id) is NO ACTION or RESTRICT, so a
// delete would fail on the first row anyway; this refuses first and says how many of each.
//
// --clear (#tstrm, docs/decisions/2026-12-02-test-shelters-removable.md) deletes the shelter's own rows first, but
// ONLY in the same transaction as the shelter row: either the shelter is gone, or nothing changed at all. It
// never leaves a half-cleared shelter. It REFUSES, by name, before touching anything:
//   - while audit_log holds any row for the shelter, UNLESS audit_scaffold_shelter() (0463) says the shelter is
//     inert scaffolding: archived, not a trial, no logins, and every audit row automatic (null actor, seeding only).
//     audit_log stays append-only by trigger (0121); this script never drops, disables or bypasses it. The database
//     itself lets a DELETE through only for such a shelter, so a real shelter's history cannot be reached this way.
//   - while any AUDITED table (one carrying a record_audit() trigger, read from the catalogue) holds rows for a shelter
//     that is NOT scaffolding: deleting those writes NEW audit_log rows for it. (A scaffold shelter's new rows are
//     deleted last, in the same transaction.)
// REFUSES ALWAYS: `lanna` by name, more than one shelter, an unknown key.
import { parseEnvArg, loadEnv, projectRef } from "./lib/env.mjs";
import { settleShelterRef, shelterRefKind } from "./lib/shelter-ref.mjs";
import { exitWith } from "./lib/exit.mjs";

const PROTECTED = ["lanna"];
const CASCADE_OK = ["shelter_calendar_credentials", "shelter_drive_credentials"];

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const apply = rest.includes("--apply");
const clear = rest.includes("--clear");
const confirmIdx = rest.indexOf("--confirm-shelter");
const confirmShelter = confirmIdx < 0 ? null : rest[confirmIdx + 1];
const keys = rest.filter((a, i) => !a.startsWith("--") && !(confirmIdx >= 0 && i === confirmIdx + 1));
const stop = (m, c = 2) => { console.error(m); return c; };

async function main() {
  if (!process.argv.includes("--env")) return stop("Name the environment: --env test|uat|production.");
  if (keys.length !== 1) return stop(`Give exactly one shelter key (got ${keys.length}).`);
  let key = keys[0];
  const bare = shelterRefKind(key) === "key";
  if (bare) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) return stop(`"${key}" is not a shelter key.`);
    if (PROTECTED.includes(key)) return stop(`REFUSED: "${key}" is the live shelter and is never removed by this script.`, 1);
  }

  const env = loadEnv(envName);
  const ref = projectRef(env);
  console.log(`${apply ? "APPLY" : "Read-only"}${clear ? " (clear its rows, then remove)" : ""} on ${envName} (project ${ref}), shelter "${key}".\n`);
  const q = async (query) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 500)}`);
    return JSON.parse(t);
  };

  if (!bare) {
    const s = await settleShelterRef({ q, ref: keys[0], apply, confirm: confirmShelter });
    if (s.error) return stop(s.error, s.code);
    key = s.shelter.key;
    if (PROTECTED.includes(key)) return stop(`REFUSED: "${key}" is the live shelter and is never removed by this script.`, 1);
  }
  const found = await q(`select id, name, created_at from public.shelters where key = '${key}'`);
  if (found.length !== 1) return stop(`No shelter with key "${key}" on ${ref}.`);
  const { id, name } = found[0];
  console.log(`Found: ${name} (${id}), created ${found[0].created_at}.`);

  const tables = (await q(`select c.table_name t from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
    where c.table_schema='public' and c.column_name='shelter_id' and x.table_type='BASE TABLE' order by 1`)).map((r) => r.t);
  const counts = await q(tables.map((t) => `select '${t}' t, count(*)::int n from public."${t}" where shelter_id='${id}'`).join(" union all "));
  const blocking = counts.filter((r) => r.n > 0 && !CASCADE_OK.includes(r.t));
  const cascading = counts.filter((r) => r.n > 0 && CASCADE_OK.includes(r.t));
  console.log(`Checked ${tables.length} tables carrying shelter_id.`);
  for (const r of cascading) console.log(`  will go with it (ON DELETE CASCADE): ${r.t} ${r.n}`);

  if (blocking.length && !clear) {
    console.log("\nREFUSED: not inert. Rows still pointing at it:");
    for (const r of blocking) console.log(`  ${r.t}: ${r.n}`);
    console.log("\nAdd --clear to see whether they can be cleared with it.");
    return 1;
  }

  if (blocking.length) {
    const audited = new Set((await q(`select distinct c.relname t from pg_trigger g join pg_class c on c.oid=g.tgrelid
      join pg_namespace s on s.oid=c.relnamespace join pg_proc p on p.oid=g.tgfoid
      where s.nspname='public' and p.proname='record_audit' and not g.tgisinternal`)).map((r) => r.t));
    const scaffold = (await q(`select public.audit_scaffold_shelter('${id}') ok`))[0].ok === true;
    const audit = scaffold ? undefined : blocking.find((r) => r.t === "audit_log");
    const auditedRows = scaffold ? [] : blocking.filter((r) => audited.has(r.t));
    console.log("\nRows that point at it:");
    for (const r of blocking) {
      const note = r.t === "audit_log" ? `   (append-only history${scaffold ? "; this shelter is scaffolding, so it goes with it" : ""})` : audited.has(r.t) ? "   (audited: deleting writes history)" : "";
      console.log(`  ${r.t}: ${r.n}${note}`);
    }
    if (audit || auditedRows.length) {
      console.log("\nREFUSED: cannot clear this shelter. Nothing was changed.");
      if (audit) {
        console.log(`  - audit_log holds ${audit.n} row(s) for it. That table is append-only history. Its rows may go only for a shelter that`);
        console.log("    is archived, not a trial, has no logins, and whose every audit row is automatic (no person, seeding only).");
        console.log("    This shelter is not that, so its audit history stays and so does the shelter.");
      }
      if (auditedRows.length) {
        console.log(`  - ${auditedRows.map((r) => r.t).join(", ")}: audited. Deleting these rows would WRITE new audit_log rows`);
        console.log("    for this shelter, which would then block its removal for ever. Not scaffolding, so they stay.");
      }
      return 1;
    }
    // Every table left is plain data: clear and remove in ONE transaction. Order is found by retry: a delete refused
    // by a foreign key (another of these tables still points at it) is undone on its own (a subtransaction) and tried
    // again next pass. No progress in a pass means something outside these rows points in: the whole thing aborts.
    const list = blocking.filter((r) => r.t !== "audit_log").map((r) => `'${r.t}'`).join(",");
    const dry = apply ? "" : "raise exception 'tstrm-dry-run: % cleared cleanly, then rolled back', array_to_string(v_ok, ', ');";
    const sql = `do $do$
declare v_left text[] := array[${list}]::text[]; v_next text[]; t text; v_n int; v_ok text[] := '{}'; v_err text;
begin
  while cardinality(v_left) > 0 loop
    v_next := '{}';
    foreach t in array v_left loop
      begin
        execute format('delete from public.%I where shelter_id = %L', t, '${id}');
        v_ok := v_ok || t;
      exception when foreign_key_violation then
        v_next := v_next || t; v_err := sqlerrm;
      end;
    end loop;
    if cardinality(v_next) = cardinality(v_left) then
      raise exception 'tstrm: rows elsewhere still point at % (%); nothing was changed', array_to_string(v_left, ', '), v_err;
    end if;
    v_left := v_next;
  end loop;
  ${scaffold ? `delete from public.audit_log where shelter_id = '${id}'; v_ok := v_ok || array['audit_log'];` : ""}
  ${dry}
  delete from public.shelters where id = '${id}' and key = '${key}';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'tstrm: shelter delete removed % rows (expected 1); nothing was changed', v_n; end if;
end $do$;`;
    try {
      await q(sql);
    } catch (e) {
      if (!apply && /tstrm-dry-run/.test(e.message)) {
        console.log("\nDry run: every row above deletes cleanly and the shelter would go with them. All rolled back; nothing changed.");
        console.log("Add --apply to do it.");
        return 0;
      }
      console.log(`\nREFUSED by the database; the transaction rolled back and nothing changed:\n  ${e.message}`);
      return 1;
    }
    const left = await q(`select count(*)::int n from public.shelters where id='${id}'`);
    console.log(`\nCleared ${blocking.reduce((s, r) => s + r.n, 0)} rows in ${blocking.length} tables and deleted "${key}", in one transaction. Rows left with that id: ${left[0].n}.`);
    return 0;
  }

  console.log("Inert: no rows in any other table.");
  if (!apply) { console.log("\nDry run: nothing changed. Add --apply to delete the shelter row."); return 0; }

  // Re-check and delete in one statement-level transaction; key AND id must still match, one row only.
  const del = await q(`with d as (delete from public.shelters where id='${id}' and key='${key}' returning 1) select count(*)::int n from d`);
  if (del[0].n !== 1) return stop(`Delete removed ${del[0].n} rows (expected 1).`, 1);
  const left = await q(`select count(*)::int n from public.shelters where id='${id}'`);
  console.log(`\nDeleted "${key}". Rows left with that id: ${left[0].n}.`);
  return 0;
}
const code = await main();
await exitWith(typeof code === "number" ? code : 0);
