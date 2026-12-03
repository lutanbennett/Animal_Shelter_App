// Seed a trial shelter with the standard sample set and RECORD EVERY ROW IT WRITES (#sndpt).
//
//   node scripts/trial-sample.mjs --env test --shelter trial-1            dry run: writes, lists every row, rolls back
//   node scripts/trial-sample.mjs --env test --shelter trial-1 --apply    commits
//
// Refuses: `lanna` and any key not shaped trial-<x> (by name, before an environment is loaded); a shelter that is not
// flagged is_trial; a shelter that already holds any content row or any registry row. A sandpit is seeded once, empty.
//
// How the registry is filled, and why it is exact: the shelter holds no content before the seed, so right after the inserts
// every content row in that shelter is ours, including the rows triggers wrote alongside (label sources and the like are on
// the keep side of the line and are not registered). All of them are recorded in trial_sample_rows in the same transaction,
// plus the sample zone and enclosures by their ids. The content itself is scripts/lib/trial-sample-content.mjs.
import { parseEnvArg } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { connect, findTrialShelter, lit, NEVER_WIPED, readCatalogue, refuseKey } from "./lib/trial-shelter.mjs";
import { settleShelterRef, shelterRefKind } from "./lib/shelter-ref.mjs";
import { KEEP_TABLES } from "./lib/keep-and-clear.mjs";
import { SAMPLE_CONTACTS, SAMPLE_DONATIONS, SAMPLE_ENCLOSURES, SAMPLE_RESIDENTS, SAMPLE_VISITS, sampleContent } from "./lib/trial-sample-content.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const apply = rest.includes("--apply");
const val = (f) => { const i = rest.indexOf(f); return i < 0 ? null : rest[i + 1]; };
const stop = (m, c = 2) => { console.error(m); return c; };

async function main() {
  if (!process.argv.includes("--env")) return stop("Name the environment: --env test|uat|production.");
  const given = val("--shelter");
  const bare = given && shelterRefKind(given) === "key";
  // A key is refused by name before an environment loads; a number or uuid can only be read once the database is asked, then the same refusal runs.
  if (!given || bare) { const refused = refuseKey(given); if (refused) return stop(refused, 1); }

  const { ref, q } = connect(envName);
  let key = given;
  if (!bare) {
    const s = await settleShelterRef({ q, ref: given, apply, confirm: val("--confirm-shelter") });
    if (s.error) return stop(s.error, s.code);
    key = s.shelter.key;
    const refused = refuseKey(key);
    if (refused) return stop(refused, 1);
  }
  console.log(`${apply ? "APPLY" : "Dry run (rolls back)"} on ${envName} (project ${ref}), shelter "${key}".`);
  const found = await findTrialShelter(q, key);
  if (found.error) return stop(found.error, 1);
  const S = found.shelter.id;

  const cat = await readCatalogue(q);
  // A content table with no primary key (site_content) cannot be recorded row by row. The seed writes none, and the
  // transaction below asserts that, so the reuse wipe may clear such a table whole for this shelter.
  const all = [...cat.tables.values()].filter((t) => t.kind === "content");
  const content = all.filter((t) => t.pk?.length);

  const already = await q(`select count(*)::int n from public.trial_sample_rows where shelter_id = ${lit(S)}`);
  if (already[0].n) return stop(`REFUSED: "${key}" already has ${already[0].n} sample rows recorded. Wipe it before seeding again.`, 1);
  // Only tables with a primary key count as "already holds content". site_content (no key) holds ONE settings row per shelter,
  // created empty by the console's Seed defaults (seed_shelter_defaults), so every properly set-up sandpit has it; counting it
  // refused every shelter the console had finished setting up (found 2026-11-30, #sndpt retire). The transaction below still
  // asserts the seed changes no key-less table.
  const held = (await q(content.map((t) => `select ${lit(t.name)} t, count(*)::int n from public.${t.name} where shelter_id = ${lit(S)}`).join(" union all ")))
    .filter((r) => r.n > 0);
  if (held.length) return stop(`REFUSED: "${key}" already holds content, so a seed could not tell its rows from ours:\n  ${held.map((r) => `${r.t}: ${r.n}`).join("\n  ")}`, 1);

  // Key-less tables (site_content) may hold the console's defaults row already; the seed must leave their counts as they are.
  const noPkBefore = Object.fromEntries(cat.noPk.length
    ? (await q(cat.noPk.map((t) => `select ${lit(t)} t, count(*)::int n from public.${t} where shelter_id = ${lit(S)}`).join(" union all "))).map((r) => [r.t, r.n])
    : []);

  // The ONE seeding procedure lives in the database (0468, trial_seed_sample_core), shared with the console's one-press button;
  // the content is the one definition in scripts/lib/trial-sample-content.mjs. This script keeps only its guards and its report.
  const skip = [...KEEP_TABLES, ...NEVER_WIPED];
  const sql = [
    "begin;",
    `select * from public.trial_seed_sample_core(${lit(S)}::uuid, ${lit(JSON.stringify(sampleContent()))}::jsonb, ${lit(`{${skip.join(",")}}`)}::text[]) order by 1;`,
    ...cat.noPk.map((t) => `do $$ begin if (select count(*) from public.${t} where shelter_id = ${lit(S)}) <> ${noPkBefore[t] ?? 0} then raise exception 'the seed wrote into ${t}, which has no primary key and cannot be recorded'; end if; end $$;`),
    apply ? "commit;" : "rollback;",
  ].join("\n");

  const out = await q(sql, false);
  const rows = (Array.isArray(out) ? out : []).filter((r) => r.t);
  console.log("\nRecorded in trial_sample_rows (each one a row this seed wrote):");
  let total = 0;
  for (const r of rows) { total += r.n; console.log(`  ${String(r.n).padStart(4)}  ${r.t}`); }
  console.log(`  ${String(total).padStart(4)}  in all: ${SAMPLE_RESIDENTS.length} animals, ${SAMPLE_CONTACTS.length} contacts, ${SAMPLE_VISITS.length} vet visits, ${SAMPLE_DONATIONS.length} donations, 1 zone, ${SAMPLE_ENCLOSURES.length} enclosures.`);
  if (!total) return stop("Nothing was recorded; treat this run as failed.", 1);
  console.log(apply ? "\nCommitted." : "\nDry run: rolled back, nothing kept. Add --apply to seed.");
  return 0;
}

const code = await main().catch((e) => { console.error(e.message ?? e); return 1; });
await exitWith(code);
