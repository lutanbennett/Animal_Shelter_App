// Fill blood_test_values for CBC tests recorded before the values table (#cbcch t6).
//
//   node scripts/backfill-cbc-values.mjs export [--env production]
//       READ ONLY. Lists every CBC test with no values, with its results box, and copies the attached reports to
//       .local/cbc-backfill/<env>/ (gitignored: they name residents) with their text where the PDF has any.
//   node scripts/backfill-cbc-values.mjs sample --plan <plan.json> [--env production] [--count 10]
//       prints a table of reports from the plan, value by value, for a person to check against the files
//   node scripts/backfill-cbc-values.mjs load --plan <plan.json> [--env production] [--apply]
//       dry run by default: the whole write inside begin…rollback. --apply commits it.
//
// The transcription is the plan: somebody (a model, reading each file) writes
//   { "model": "<who read the reports>", "entries": [ { "testId": "…", "source": "typed" | "report",
//       "values": [ { "name": "HCT", "value": "37.2", "unit": "%", "range": "37-55" } ] } ] }
// each string copied as printed. "typed" moves what is in the results box (marked typed, and every value must be in
// the box); "report" is read from the attached file (marked extracted). The results box and the file are never changed,
// and a value already on a test is never replaced. Which names chart together: src/lib/blood-values/analytes.ts.
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { requireShelter, scriptShelterId } from "./lib/shelter-env.mjs";
import { driveOn, shelterDriveAccount } from "./lib/shelter-drive.mjs";
import { checkEntry, spread } from "./lib/cbc-backfill.mjs";
import { exitWith } from "./lib/exit.mjs";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const command = argv[0];
const value = (flag) => (argv.indexOf(flag) >= 0 ? argv[argv.indexOf(flag) + 1] : undefined);

async function main() {
  if (!["export", "sample", "load"].includes(command)) throw new Error("Give a command: export, sample or load.");
  const env = loadEnv(envName);
  const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
  if (wrong) throw new Error(wrong);
  if (!env.SUPABASE_ACCESS_TOKEN) throw new Error("SUPABASE_ACCESS_TOKEN is required.");
  await requireShelter(env, envName);
  const shelterId = scriptShelterId(env, envName);
  if (!shelterId) throw new Error("No shelter is set (DEV_SHELTER_ID, or SHELTER_ID in the environment's file).");

  const query = async (statement) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: statement }),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(body);
    return body ? JSON.parse(body) : [];
  };
  const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
  const out = fileURLToPath(new URL(`../.local/cbc-backfill/${envName}/`, import.meta.url));

  const waiting = () =>
    query(`
      select b.id, b.date::text as date, b.results, r.name || ' (' || r.resident_code || ')' as resident, r.species,
        coalesce((select json_agg(t2.name) from blood_tests o join blood_test_types t2 on t2.id = o.blood_test_type_id
                  where o.resident_id = b.resident_id and o.date = b.date and o.id <> b.id), '[]') as others,
        coalesce((select json_agg(json_build_object('id', a.drive_file_id, 'name', a.file_name) order by a.uploaded_at)
                  from attachments a where a.owner_type = 'blood_test' and a.owner_id = b.id), '[]') as files
      from blood_tests b
      join blood_test_types t on t.id = b.blood_test_type_id
      join residents r on r.id = b.resident_id
      where b.shelter_id = ${q(shelterId)} and t.name ilike 'CBC%'
        and not exists (select 1 from blood_test_values v where v.blood_test_id = b.id)
      order by b.date, r.name, b.id`);

  if (command === "export") {
    const tests = await waiting();
    mkdirSync(join(out, "files"), { recursive: true });
    let drive;
    for (const test of tests) {
      const texts = [];
      for (const [i, file] of test.files.entries()) {
        const path = join(out, "files", `${test.id}-${i + 1}${(extname(file.name ?? "") || ".bin").toLowerCase()}`);
        try {
          if (!existsSync(path)) {
            drive ??= driveOn(await shelterDriveAccount({ env, query, shelterId }));
            writeFileSync(path, await drive.bytes(`/files/${encodeURIComponent(file.id)}?alt=media`));
          }
          file.path = path;
          if (path.endsWith(".pdf")) {
            const text = execFileSync("pdftotext", ["-simple", "-enc", "UTF-8", path, "-"], { encoding: "utf8" }).trim();
            if (text) texts.push(text);
          }
        } catch (e) {
          file.error = e.message.slice(0, 200);
        }
      }
      test.text = texts.join("\n\n") || null;
    }
    writeFileSync(join(out, "manifest.json"), JSON.stringify({ env: envName, shelterId, tests }, null, 1));
    const n = (f) => tests.filter(f).length;
    console.log(`${envName}: ${tests.length} CBC tests with no values. ${n((t) => t.results)} have something typed, ${n((t) => t.files.length)} have a file, ${n((t) => !t.results && !t.files.length)} have neither.`);
    console.log(`Files that could not be fetched: ${tests.flatMap((t) => t.files).filter((f) => f.error).length}. Manifest: ${join(out, "manifest.json")}`);
    return;
  }

  const planPath = value("--plan");
  if (!planPath) throw new Error("--plan <plan.json> is required.");
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  if (!plan.model) throw new Error('The plan needs "model": who read the reports.');
  const manifestPath = join(out, "manifest.json");
  const saved = existsSync(manifestPath) ? new Map(JSON.parse(readFileSync(manifestPath, "utf8")).tests.map((t) => [t.id, t])) : new Map();
  // The database says what is still waiting; the export adds each file's text.
  const tests = new Map((await waiting()).map((t) => [t.id, { ...t, text: saved.get(t.id)?.text ?? null }]));

  const checked = plan.entries.map((entry) => ({ entry, test: tests.get(entry.testId), ...checkEntry(entry, tests.get(entry.testId)) }));
  const problems = checked.flatMap((c) => c.problems);
  const ids = plan.entries.map((e) => e.testId);
  if (new Set(ids).size !== ids.length) problems.push("A test is listed twice in the plan.");
  if (problems.length) throw new Error(`Nothing was written.\n${problems.join("\n")}`);

  if (command === "sample") {
    for (const { entry, test, rows, notInText } of spread(checked, Number(value("--count") ?? 10))) {
      console.log(`\n**${test.resident}, ${test.date}** (${entry.source === "typed" ? "moved from the results box" : "read from the report"})`);
      for (const f of saved.get(test.id)?.files ?? []) console.log(`File: ${f.path ?? f.name}`);
      console.log("\n| Printed name | Value | Unit | Normal range |\n| --- | --- | --- | --- |");
      for (const r of rows) {
        const range = r.range_text ?? (r.range_low === null ? "" : `${r.range_low} - ${r.range_high}`);
        console.log(`| ${r.printed_name} | ${r.qualifier ?? ""}${r.value ?? r.value_text ?? ""} | ${r.unit ?? ""} | ${range} |`);
      }
      if (notInText.length && test.text) console.log(`\nNot found in the file's text, check these: ${notInText.join(", ")}`);
    }
    return;
  }

  const apply = argv.includes("--apply");
  const lines = checked.flatMap(({ entry, rows }) =>
    rows.map((r) => {
      const typed = entry.source === "typed";
      return `(${[entry.testId, r.analyte, r.printed_name, r.value, r.qualifier, r.value_text, r.unit, r.range_low, r.range_high, r.range_text, typed ? "typed" : "extracted", typed ? null : plan.model].map(q).join(", ")})`;
    }),
  );
  const statement = `
    with ins as (
      insert into blood_test_values (shelter_id, blood_test_id, analyte, printed_name, value, qualifier, value_text, unit,
                                     range_low, range_high, range_text, value_source, read_by_model, read_at)
      select b.shelter_id, b.id, x.analyte, x.printed_name, x.value::numeric, x.qualifier, x.value_text, x.unit,
             x.range_low::numeric, x.range_high::numeric, x.range_text, x.source, x.model, case when x.model is null then null else now() end
      from (values ${lines.join(",\n")})
        as x(test_id, analyte, printed_name, value, qualifier, value_text, unit, range_low, range_high, range_text, source, model)
      join blood_tests b on b.id = x.test_id::uuid and b.shelter_id = ${q(shelterId)}
      on conflict (blood_test_id, analyte, (coalesce(unit, ''))) do nothing
      returning blood_test_id, value_source)
    select count(*)::int as values, count(distinct blood_test_id)::int as tests,
           (count(*) filter (where value_source = 'typed'))::int as typed from ins;`;
  // The header gives current_shelter_id() its shelter, as the app's requests do.
  const [counts] = await query(`begin;
    select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelterId)})::text, true);
    ${statement}
    ${apply ? "commit" : "rollback"};`);

  const blankValues = plan.entries.flatMap((e) => e.values ?? []).filter((v) => !String(v.value ?? "").trim()).length;
  const left = tests.size - plan.entries.length;
  console.log(`${envName}, ${apply ? "SAVED" : "DRY RUN (rolled back, nothing saved)"}: ${counts.values} values on ${counts.tests} tests (${counts.typed} typed, ${counts.values - counts.typed} read from reports).`);
  console.log(`Lines left blank: ${blankValues}. CBC tests still without values and not in this plan: ${left}.`);
}

try {
  await main();
} catch (e) {
  console.error(e.message);
  await exitWith(1);
}
