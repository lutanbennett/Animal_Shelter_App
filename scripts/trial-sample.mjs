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
import { randomUUID } from "node:crypto";
import { parseEnvArg } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { connect, findTrialShelter, keyExpr, lit, readCatalogue, refuseKey } from "./lib/trial-shelter.mjs";
import {
  SAMPLE_CONTACTS, SAMPLE_DONATIONS, SAMPLE_ENCLOSURES, SAMPLE_RESIDENTS, SAMPLE_VISITS, SAMPLE_ZONE,
} from "./lib/trial-sample-content.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const apply = rest.includes("--apply");
const val = (f) => { const i = rest.indexOf(f); return i < 0 ? null : rest[i + 1]; };
const stop = (m, c = 2) => { console.error(m); return c; };

async function main() {
  if (!process.argv.includes("--env")) return stop("Name the environment: --env test|uat|production.");
  const key = val("--shelter");
  const refused = refuseKey(key);
  if (refused) return stop(refused, 1);

  const { ref, q } = connect(envName);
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

  // ids decided here so every insert can point at the others
  const zone = randomUUID();
  const encl = Object.fromEntries(SAMPLE_ENCLOSURES.map((e) => [e.ref, randomUUID()]));
  const res = Object.fromEntries(SAMPLE_RESIDENTS.map((r) => [r.ref, randomUUID()]));
  const con = Object.fromEntries(SAMPLE_CONTACTS.map((c) => [c.ref, randomUUID()]));
  const v = (x) => (x === null || x === undefined ? "null" : typeof x === "number" || typeof x === "boolean" ? String(x) : lit(x));
  const daysAgo = (d) => `(current_date - ${Math.round(d)})`;
  const sid = lit(S);

  const sql = [
    "begin;",
    // Triggers that read the caller's shelter (current_shelter_id()) see this one, and only for this transaction.
    `select set_config('request.headers', json_build_object('x-shelter-id', ${sid})::text, true);`,
    `insert into public.zones (id, name, name_th, shelter_id) values (${lit(zone)}, ${v(SAMPLE_ZONE.name)}, ${v(SAMPLE_ZONE.name_th)}, ${sid});`,
    ...SAMPLE_ENCLOSURES.map((e) => `insert into public.enclosures (id, name, zone_id, capacity, shelter_id) values (${lit(encl[e.ref])}, ${v(e.name)}, ${lit(zone)}, ${e.capacity}, ${sid});`),
    ...SAMPLE_RESIDENTS.map((r) => `insert into public.residents (id, name, species, breed, sex, estimated_age_years, age_estimated_on, intake_date, bio, hook_line, ideal_home,
        size, energy_level, good_with_dogs, good_with_cats, good_with_children, colour, is_desexed, ready_for_adoption, shelter_id)
      values (${lit(res[r.ref])}, ${v(r.name)}, ${v(r.species)}, ${v(r.breed)}, ${v(r.sex)}, ${r.age}, current_date, ${daysAgo(r.days)}, ${v(r.bio)}, ${v(r.hook ?? null)}, ${v(r.home ?? null)},
        ${v(r.size)}, ${v(r.energy)}, ${v(r.dogs)}, ${v(r.cats)}, ${v(r.kids)}, ${v(r.colour)}, ${r.desexed}, ${r.ready}, ${sid});`),
    ...SAMPLE_RESIDENTS.map((r) => `insert into public.placement_history (resident_id, placement_type, start_date, zone_id, enclosure_id, shelter_id)
      values (${lit(res[r.ref])}, 'Intake', ${daysAgo(r.days)}::timestamptz, ${lit(zone)}, ${lit(encl[r.encl])}, ${sid});`),
    ...SAMPLE_RESIDENTS.flatMap((r) => r.weights.map(([d, kg]) => `insert into public.weight (resident_id, date, weight_kg, shelter_id) values (${lit(res[r.ref])}, ${daysAgo(d)}, ${kg}, ${sid});`)),
    ...SAMPLE_CONTACTS.map((c) => `insert into public.contacts (id, name, type, phone, notes, shelter_id) values (${lit(con[c.ref])}, ${v(c.name)}, ${v(c.type)}, ${v(c.phone)}, ${v(c.notes)}, ${sid});`),
    ...SAMPLE_VISITS.map(([r, d, reason, status, cost]) => `insert into public.clinic_visits (resident_id, appointment_date, reason, status, cost, shelter_id)
      values (${lit(res[r])}, (current_date + ${d})::timestamptz + interval '10 hours', ${v(reason)}, ${v(status)}, ${v(cost)}, ${sid});`),
    ...SAMPLE_DONATIONS.map(([d, donor, method, note, designation, r]) => `insert into public.donations (received_on, donor_name, method, note, designation, designation_resident_id, contact_id, shelter_id)
      values (${daysAgo(d)}, ${v(donor)}, ${v(method)}, ${v(note)}, ${v(designation)}, ${r ? lit(res[r]) : "null"}, ${donor === "Sample Pet Supplies" ? lit(con.vendor) : "null"}, ${sid});`),
    ...cat.noPk.map((t) => `do $$ begin if (select count(*) from public.${t} where shelter_id = ${sid}) <> ${noPkBefore[t] ?? 0} then raise exception 'the seed wrote into ${t}, which has no primary key and cannot be recorded'; end if; end $$;`),
    // Record every content row now in this shelter (it held none before), and the physical sample rows by id.
    ...content.map((t) => `insert into public.trial_sample_rows (shelter_id, table_name, row_id) select ${sid}, ${lit(t.name)}, ${keyExpr(t)} from public.${t.name} x where x.shelter_id = ${sid};`),
    `insert into public.trial_sample_rows (shelter_id, table_name, row_id) values (${sid}, 'zones', '(${zone})')${SAMPLE_ENCLOSURES.map((e) => `, (${sid}, 'enclosures', '(${encl[e.ref]})')`).join("")};`,
    `select table_name t, count(*)::int n from public.trial_sample_rows where shelter_id = ${sid} group by 1 order by 1;`,
    apply ? "commit;" : "rollback;",
  ].join("\n");

  const out = await q(sql, false);
  const rows = Array.isArray(out) ? out : [];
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
