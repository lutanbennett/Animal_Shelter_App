#!/usr/bin/env node
// exit-ok: every process.exit precedes the first database call
// Put Buddhist-era years (2569) that were stored as Gregorian years back to the Gregorian year (2026), for named residents (#drtre t9).
//
//   node scripts/fix-buddhist-dates.mjs --env production --shelter lanna --residents R-0003,R-0005
//       DRY RUN (the default): prints every value it would change, then runs the whole change inside begin...rollback,
//       so a database rule that would refuse it is found now.
//   ... --apply --confirm <the count the dry run printed>
//       writes a receipt of the old values to the main checkout's gitignored .local/ FIRST, then commits.
//
// It changes the database only. No Drive call: a photo already filed in a "6907" folder stays there until the folder move
// (#drtre t12/t13), which dates folders from date_taken.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { exitWith } from "./lib/exit.mjs";
import { DATE_COLUMNS, correctValue } from "./lib/drive-tidy.mjs";

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
const value = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : undefined; };
const apply = args.includes("--apply");
const shelter = value("--shelter");
const codes = (value("--residents") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const stop = (m) => { console.error(m); process.exit(2); };
if (!shelter || !codes.length || codes.some((c) => !/^R-\d{4}$/.test(c))) stop("Usage: --shelter <shelters.key> --residents R-0001,R-0002 [--apply --confirm <count>]");

const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(`Refusing: ${wrong}`);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text.slice(0, 600));
  return text ? JSON.parse(text) : [];
}

async function main() {
  const residents = await query(
    `select r.id, r.resident_code as code from public.residents r join public.shelters s on s.id = r.shelter_id
     where s.key = ${q(shelter)} and r.resident_code in (${codes.map(q).join(",")})`,
  );
  const missing = codes.filter((c) => !residents.some((r) => r.code === c));
  if (missing.length) throw new Error(`Not found in shelter ${shelter}: ${missing.join(", ")}. Nothing was changed.`);

  // One change per row, so a row's start and end move together and a start<=end rule is never half-broken.
  const rows = [];
  for (const r of residents) {
    for (const { table, columns, match } of DATE_COLUMNS) {
      const select = columns.map((c) => `${c}::text as ${c}`).join(", ");
      const found = await query(`select id, ${select} from public.${table} where ${match.replaceAll(":id", q(r.id))}`);
      for (const row of found) {
        const changes = columns.flatMap((c) => {
          const fixed = correctValue(row[c]);
          return fixed ? [{ column: c, before: row[c], ...fixed }] : [];
        });
        if (changes.length) rows.push({ code: r.code, table, id: row.id, changes });
      }
    }
  }
  const count = rows.reduce((n, r) => n + r.changes.length, 0);
  console.log(`${apply ? "APPLY" : "DRY RUN"} on ${envName}, shelter ${shelter}: ${count} value(s) in ${rows.length} row(s).`);
  for (const r of rows.sort((a, b) => a.code.localeCompare(b.code) || a.table.localeCompare(b.table))) {
    for (const c of r.changes) {
      console.log(`  ${r.code}  ${r.table}.${c.column}  ${c.before} -> ${c.after}${c.clamped ? "  (29 February moved to the 28th)" : ""}  [${r.id}]`);
    }
  }
  for (const code of codes) if (!rows.some((r) => r.code === code)) console.log(`  ${code}  no Buddhist-era value found`);
  if (!count) return 0;

  if (apply && value("--confirm") !== String(count)) throw new Error(`--apply needs --confirm ${count}. Nothing was changed.`);
  const updates = rows.map(
    (r) => `update public.${r.table} set ${r.changes.map((c) => `${c.column} = ${q(c.after)}`).join(", ")} where id = ${q(r.id)};
    get diagnostics n = row_count; if n <> 1 then raise exception 'expected one row in ${r.table}, changed %', n; end if;`,
  );
  // placement_history's dates are immutable to the app, and a deceased resident's records are locked. Both are lifted for this
  // one transaction only; the audit triggers stay on.
  const body = `do $$ declare n int; begin
    perform set_config('app.deceased_lock_bypass', 'on', true);
    alter table public.placement_history disable trigger placement_history_immutable;
    ${updates.join("\n    ")}
    alter table public.placement_history enable trigger placement_history_immutable;
    perform set_config('app.deceased_lock_bypass', 'off', true);
  end $$;`;

  if (!apply) {
    await query(`begin; ${body} rollback;`);
    console.log(`\nThe database accepted the whole change and it was rolled back. To do it:\n  node scripts/fix-buddhist-dates.mjs --env ${envName} --shelter ${shelter} --residents ${codes.join(",")} --apply --confirm ${count}`);
    return 0;
  }
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
  const dir = join(dirname(common), ".local");
  mkdirSync(dir, { recursive: true });
  const base = join(dir, `${envName}-RESIDENT-DATA-buddhist-dates-before-${new Date().toISOString().slice(0, 10)}`);
  let path = `${base}.json`;
  for (let n = 2; existsSync(path); n++) path = `${base}-${n}.json`;
  writeFileSync(path, JSON.stringify(rows, null, 2), { flag: "wx" });
  console.log(`Receipt of the old values: ${path}`);
  await query(`begin; ${body} commit;`);
  console.log(`Done: ${count} value(s) corrected. Run it again without --apply to see none left.`);
  return 0;
}

main().then(
  (code) => exitWith(code),
  (e) => { console.error(`FAIL: ${e.message}`); return exitWith(1); },
);
