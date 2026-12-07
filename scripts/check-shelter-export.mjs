// Fails if the per-shelter export could start including another shelter's rows (#sxyw3). OFFLINE: it needs no database.
//   node scripts/check-shelter-export.mjs
// What it asserts, against a fixture catalogue and the real registry:
//   1. every scoped table is read with exactly `shelter_id = '<the shelter>'`, and the shelter's own row only for `shelters`;
//   2. a table the registry leaves out is not read at all, and every unscoped table in the registry has a treatment;
//   3. parents load before children, and a foreign-key cycle is reported rather than looped on;
//   4. a row with no shelter is looked for in every scoped table (so it is refused, not dropped or included);
//   5. the CLI builds no row filter of its own (all filters come from scripts/lib/shelter-export.mjs);
//   6. the readable copy (--readable, #offbd) leaves out secrets and installation lists, and its CSV and zip round-trip exactly;
//   7. the direct route (#xptok) refuses a connection string for another project, keeps the password out of it, and wraps a read
//      as one JSON array.
// What it cannot assert: that the live schema matches the fixture. That is `node scripts/shelter-export.mjs --prove`, which
// needs a dev database holding a second shelter and a throwaway PostgreSQL server (docs/decisions/2026-11-17-per-shelter-export.md).
import fs from "node:fs";
import { foreignRows, insertSql, loadOrder, nullRowsSql, parseCsv, planTables, readablePlan, selectSql, toCsv, unzipFiles, zipFiles } from "./lib/shelter-export.mjs";
import { directConnection, exportRoute, psqlScript } from "./lib/export-sql.mjs";

const A = "11111111-1111-4111-8111-111111111111";
const bad = [];
const expect = (ok, msg) => { if (!ok) bad.push(msg); };

const cols = (...n) => n.map((name) => ({ name }));
const fixture = {
  tables: [
    { name: "residents", scoped: true, columns: cols("id", "shelter_id", "name") },
    { name: "weights", scoped: true, columns: cols("id", "shelter_id", "resident_id") },
    { name: "a_cycle", scoped: true, columns: cols("id", "shelter_id", "b_id") },
    { name: "b_cycle", scoped: true, columns: cols("id", "shelter_id", "a_id") },
    { name: "shelters", scoped: false, columns: cols("id", "key") },
    { name: "units", scoped: false, columns: cols("id", "label") },
    { name: "status_alert_runs", scoped: false, columns: cols("id") },
  ],
  fks: [
    { child: "weights", parent: "residents" }, { child: "a_cycle", parent: "b_cycle" }, { child: "b_cycle", parent: "a_cycle" },
    { child: "residents", parent: "shelters" }, { child: "weights", parent: "units" }, { child: "residents", parent: "residents" },
  ],
};
const fixtureRegistry = { exportTreatment: { shelters: "own-row", units: "all", status_alert_runs: "none" } };

const plan = planTables(fixture, fixtureRegistry);
expect(plan.problems.length === 0, `fixture plan has problems: ${plan.problems.join("; ")}`);
const names = plan.tables.map((t) => t.name);
expect(!names.includes("status_alert_runs"), "a table treated as 'none' was exported");
expect(names.indexOf("shelters") < names.indexOf("residents") && names.indexOf("residents") < names.indexOf("weights") && names.indexOf("units") < names.indexOf("weights"), `parents must load before children: ${names.join(", ")}`);
expect(plan.cyclic.join() === "a_cycle,b_cycle", `the cycle should be reported, got [${plan.cyclic}]`);
expect(loadOrder(["x"], [{ child: "x", parent: "x" }]).cyclic.length === 0, "a self-referencing table is not a cycle");

for (const t of plan.tables) {
  const s = selectSql(t, A);
  const want = t.kind === "scoped" ? `shelter_id = '${A}'` : t.kind === "own-row" ? `id = '${A}'` : "true";
  expect(s.where === want, `${t.name}: filter is "${s.where}", expected "${want}"`);
  expect(s.count.includes(`where ${want}`) && s.page(0, 5).includes(`where ${want}`), `${t.name}: count/page SQL does not carry the filter`);
}
expect(!plan.tables.some((t) => t.kind === "scoped" && selectSql(t, A).where === "true"), "a scoped table would be read unfiltered");
expect(planTables(fixture, { exportTreatment: {} }).problems.length === 3, "an unscoped table with no treatment must be a problem (shelters, units, status_alert_runs)");
expect(planTables(fixture, { exportTreatment: { ...fixtureRegistry.exportTreatment, ghost: "all" } }).problems.some((p) => p.startsWith("ghost")), "a treatment for a table that is not unscoped must be a problem");
const nulls = nullRowsSql(plan.tables);
for (const t of plan.tables.filter((x) => x.kind === "scoped")) expect(nulls.includes(`'${t.name}'`) && nulls.includes("shelter_id is null"), `${t.name}: null-shelter rows are not looked for`);
expect(!/'shelters'|'units'/.test(nulls), "null-shelter look-up should cover scoped tables only");
let threw = false; try { selectSql(plan.tables[0], "x' or true --"); } catch { threw = true; }
expect(threw, "a shelter id that is not a uuid must be refused");
let collided = false; try { insertSql(plan.tables[0], [{ id: "$z$" }], "z"); } catch { collided = true; }
expect(collided, "a dollar-quote collision must throw, not corrupt the SQL");

// 7. the direct route (#xptok)
expect(nullRowsSql([{ name: "translations", kind: "scoped" }]).includes("shelter_id is null and table_name <> 'platform_content'"), "platform translations must be excused, and only those");
{
  const ok = directConnection("postgresql://postgres.abc:p%40ss@pooler.example:5432/postgres", "abc");
  expect(ok.password === "p@ss" && !ok.dbUrl.includes("ss@"), "the password must be taken out of the connection string");
  expect(!directConnection("postgresql://postgres:x@db.abc.supabase.co:5432/postgres", "abc").error, "the project's direct host must be accepted");
  const other = directConnection("postgresql://postgres.zzz:secretpw@pooler.example:5432/postgres", "abc");
  expect(other.error && !other.error.includes("secretpw"), "a connection string for another project must be refused, without repeating it");
  expect(exportRoute({ SUPABASE_DB_URL: "x", SUPABASE_ACCESS_TOKEN: "y" }) === "direct" && exportRoute({ SUPABASE_ACCESS_TOKEN: "y" }) === "api" && exportRoute({}) === null, "route choice is wrong");
  expect(psqlScript("select 1 as n").includes("json_agg") && !psqlScript("insert into t values (1)").includes("json_agg"), "a read is wrapped as JSON and an insert is not");
}

// 6. the readable copy (#offbd): installation-wide lists and stored secrets are left out, secret columns dropped, a foreign row
// is counted, and a CSV with commas, quotes, newlines and Thai survives the zip and the parse unchanged.
{
  const withSecrets = [
    ...plan.tables,
    { name: "shelter_drive_credentials", kind: "scoped", columns: cols("shelter_id", "refresh_token_enc") },
    { name: "people", kind: "scoped", columns: cols("id", "shelter_id", "api_secret", "name") },
  ];
  const rp = readablePlan(withSecrets);
  expect(!rp.include.some((t) => t.name === "units"), "an installation-wide list ('all') must not be in the readable copy");
  expect(!rp.include.some((t) => t.name === "shelter_drive_credentials"), "stored Google credentials must not be in the readable copy");
  const people = rp.include.find((t) => t.name === "people");
  expect(people && !people.columns.some((c) => c.name === "api_secret") && people.dropped.includes("api_secret"), "a secret column must be dropped and named");
  expect(rp.include.some((t) => t.name === "shelters" && t.kind === "own-row"), "the shelter's own row belongs in the readable copy");
  expect(foreignRows({ kind: "scoped" }, [{ shelter_id: A }, { shelter_id: "other" }], A) === 1, "a row of another shelter must be counted");
  expect(foreignRows({ kind: "own-row" }, [{ id: A }], A) === 0, "the shelter's own row is not foreign");
  const rows = [{ x: 'a,"b"\r\nc', y: { k: 1 } }, { x: null, y: "ไทย" }];
  const zipped = zipFiles([{ name: "t.csv", data: Buffer.from(toCsv(cols("x", "y"), rows), "utf8") }]);
  const [back] = unzipFiles(zipped);
  const parsed = parseCsv(back.data.toString("utf8"));
  expect(back.name === "t.csv" && parsed.header.join() === "x,y" && parsed.rows.length === 2, "zip/CSV round trip lost the file, header or rows");
  expect(parsed.rows[0][0] === 'a,"b"\r\nc' && parsed.rows[0][1] === '{"k":1}' && parsed.rows[1][0] === "" && parsed.rows[1][1] === "ไทย", `CSV round trip changed a value: ${JSON.stringify(parsed.rows)}`);
}

// the real registry: every unscoped table recorded there has an export treatment
const reg = JSON.parse(fs.readFileSync("docs/tenancy-shared-tables-registry.json", "utf8"));
for (const t of Object.keys(reg.tables)) expect(["all", "own-row", "none"].includes(reg.exportTreatment?.[t]), `registry: ${t} has no exportTreatment (all | own-row | none)`);
for (const t of Object.keys(reg.exportTreatment ?? {})) expect(reg.tables[t], `registry: exportTreatment names ${t}, which is not a recorded unscoped table`);

// the CLI makes no filter of its own
const cli = fs.readFileSync("scripts/shelter-export.mjs", "utf8");
// \b: `subject_shelter_id` (a look-up of a request or log row) is not the `shelter_id` row filter; `_` is a word character.
expect(!/\bshelter_id\s*=/.test(cli.replace(/\/\/.*$/gm, "")), "scripts/shelter-export.mjs builds a shelter filter of its own; it must come from scripts/lib/shelter-export.mjs");
expect(!/\bshelter_id\s*=\s*'\$\{/.test(cli),"scripts/shelter-export.mjs interpolates a shelter_id filter itself");
expect(!/writeFileSync\([^)]*\b(script|plain)\b/.test(cli), "the CLI writes the plaintext script to disk");

bad.forEach((b) => console.log(`FAIL  ${b}`));
console.log(bad.length ? "NOT CLEAN" : "the shelter export reads only the named shelter's rows (fixture and registry)");
process.exit(bad.length ? 1 : 0);
