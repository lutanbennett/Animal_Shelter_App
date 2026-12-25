#!/usr/bin/env node
// Correct the line items of three sheet bills from their photographs (#blimp t64). Amounts and totals never change.
//
//   node scripts/correct-bill-lines.mjs --env production              dry run: finds each bill, runs the change in begin..rollback, prints before and after
//   node scripts/correct-bill-lines.mjs --env production --apply --confirm 1     does it (2 = the number of bills the dry run printed)
//
// A bill is found by supplier name, total, and its current line shape; anything but exactly one match is a refusal.
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";

const argv = process.argv.slice(2);
const { name: envName } = parseEnvArg(argv);
const apply = argv.includes("--apply");
const confirm = argv.includes("--confirm") ? argv[argv.indexOf("--confirm") + 1] : null;
const env = loadEnv(envName);
if (!env.SUPABASE_ACCESS_TOKEN || !env.NEXT_PUBLIC_SUPABASE_URL) { console.error("Needs SUPABASE_ACCESS_TOKEN and NEXT_PUBLIC_SUPABASE_URL for this env."); await exitWith(2); }
const ref = projectRef(env);
async function q(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text(); if (!r.ok) throw new Error(t); return t ? JSON.parse(t) : [];
}
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

// Bill 96: six lines whose labels slipped; amounts in position order 800, 100, 500, 180, 1600, 900. Only descriptions change.
const bill96 = { supplier: "Jaidee", total: 4080, amounts: [800, 100, 500, 180, 1600, 900], descriptions: [
  "Name hidden by fingers on the photo (800.00)",
  "5 x @20.00 (name not readable on the photo)",
  "Vet/doctor fee, 5 x @100.00",
  "Name hidden by fingers on the photo (180.00)",
  "Feeding tube/8 (Blue...)",
  "Pediatric care" ] };
// Bill 639: one line of 3,530. Split off the 1,100 lab work (receipt 931856); the 2,430 (receipt 931855, no photo) stays as one line.
const bill639 = { supplier: "Novel", total: 3530, amounts: [3530] };

async function job() {
  const out = [];
  for (const b of [bill96]) { // bill 639 was applied on production 2026-12-25, so it is no longer a job
    const found = await q(`select b.id, b.shelter_id, (select json_agg(json_build_object('id',l.id,'position',l.position,'amount',l.amount,'description',l.description,'kind_id',l.kind_id) order by l.position, l.id) from bill_lines l where l.bill_id=b.id) lines
      from bills b join suppliers s on s.id=b.supplier_id where b.voided_at is null and b.amount=${b.total} and s.name ilike ${lit("%" + b.supplier + "%")}`);
    const key = (a) => JSON.stringify(a.map(Number).sort((x, y) => x - y));
    const match = found.filter((x) => { const k = key((x.lines ?? []).map((l) => l.amount)); return k === key(b.amounts) || k === key([b.total]); });
    console.log(`${b.supplier} ${b.total}: ${found.length} bills of that supplier and total, ${match.length} with the expected line shape`);
    if (match.length !== 1) { console.log("  refusing: not exactly one match. Lines on the bills found (position, amount, description, no names):"); for (const x of found) console.log("   ", JSON.stringify((x.lines ?? []).map((l) => [l.position, Number(l.amount), l.description]))); continue; }
    out.push({ b, bill: match[0] });
  }
  return out;
}
function sqlFor({ b, bill }) {
  if (b === bill96 && bill.lines.length === 1) {
    const o = bill.lines[0].id, d = b.descriptions, a = b.amounts;
    const ins = d.slice(1).map((x, i) => `insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, resident_id, clinic_visit_id, vat_applicable) select shelter_id, bill_id, ${i + 2}, kind_id, ${lit(x)}, ${a[i + 1]}, resident_id, clinic_visit_id, vat_applicable from bill_lines where id=${lit(o)};`).join("\n");
    // the brief: line 1 is Medicine, line 3 is Vet appointment; the rest keep the one line's own type
    return `update bill_lines set amount=${a[0]}, position=1, description=${lit(d[0])}, kind_id=(select id from bill_kinds where shelter_id=${lit(bill.shelter_id)} and key='medicine') where id=${lit(o)};\n${ins}\nupdate bill_lines set kind_id=(select id from bill_kinds where shelter_id=${lit(bill.shelter_id)} and key='vet_appointment') where bill_id=${lit(bill.id)} and position=3;`;
  }
  if (b === bill96) return b.descriptions.map((d, i) => `update bill_lines set description=${lit(d)} where id=${lit(bill.lines.find((l) => Number(l.amount) === b.amounts[i]).id)};`).join("\n");
  const l = bill.lines[0];
  const lab = `(select id from bill_kinds where shelter_id=${lit(bill.shelter_id)} and label ilike 'lab work' limit 1)`;
  return `update bill_lines set amount=2430, description=${lit("Receipt 931855, page 1 (not photographed yet): items not known")} where id=${lit(l.id)};
insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount) values (${lit(bill.shelter_id)}, ${lit(bill.id)}, ${l.position + 1}, ${lab}, 'Lab work (laboratory), receipt 931856', 1100);`;
}
const jobs = await job();
const body = jobs.map(sqlFor).join("\n");
const ids = jobs.map((j) => lit(j.bill.id)).join(",") || "null";
const check = `select b.amount, (select sum(l.amount) from bill_lines l where l.bill_id=b.id) lines_sum, (select json_agg(json_build_object('p',l.position,'a',l.amount,'d',l.description) order by l.position) from bill_lines l where l.bill_id=b.id) lines from bills b where b.id in (${ids})`;
if (!jobs.length) { console.log("nothing to do"); await exitWith(1); }
else if (!apply) {
  console.log("before:", JSON.stringify(jobs.map((j) => j.bill.lines)));
  // The Management API runs one request in one transaction when sent as a single script, so raise at the end to roll back and read nothing back; verify sums by raising them.
  try { await q(`begin;\n${body}\ndo $$ declare s text; begin select string_agg(x,';') into s from (select b.id::text||':'||b.amount||'='||coalesce(sum(l.amount),0) x from bills b join bill_lines l on l.bill_id=b.id where b.id in (${jobs.map((j) => lit(j.bill.id)).join(",")}) group by b.id) z; raise exception 'DRYRUN %', s; end $$;\nrollback;`); }
  catch (e) { console.log("dry run result (rolled back):", String(e.message).match(/DRYRUN[^"]*/)?.[0] ?? e.message); }
  console.log("dry run only. To apply: add --apply --confirm " + jobs.length);
} else {
  if (confirm !== String(jobs.length)) { console.error(`--confirm must equal ${jobs.length}`); await exitWith(2); }
  await q(`begin;\n${body}\ncommit;`);
  console.log("applied. read back:", JSON.stringify(await q(check)));
}
if (jobs.length) await exitWith(0);
