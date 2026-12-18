// Refresh UAT from production in one go, from the PC (#uatrf t9). The same copy module the production cron calls
// (worker/uat-refresh.mjs): same order, scrub, refusal on a missed scrub, shelter_hosts remap and Drive-id blanking.
// Run from the MAIN checkout (the .env.deploy.* files live there):
//   node ../Animal_Shelter_uatrf-pcscript/scripts/uat-refresh.mjs --dry-run     counts per table, writes nothing
//   node scripts/uat-refresh.mjs --apply                                         the real refresh (Lutan starts this)
// It writes a run row (source 'script') into production's progress table, so the console shows a PC run. Refuses while the
// console or cron has a live run. UAT only: there is no argument that names a target (docs/decisions/2026-12-18-uat-refresh-pc-script.md).
import { loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { resolveTarget, parseArgs } from "./lib/uat-refresh-target.mjs";
import { COPY_TABLES } from "../worker/uat-refresh-plan.mjs";
import { CATALOG_SQL, catalogFromRows, coverageProblems, runUatRefreshTick } from "../worker/uat-refresh.mjs";

const args = parseArgs(process.argv.slice(2));
const target = args.problems.length ? { ok: false, problems: args.problems } : resolveTarget(loadEnv("production"), loadEnv("uat"));
if (!target.ok) { console.error(`REFUSED:\n- ${target.problems.join("\n- ")}`); await exitWith(2); }
else {
  const env = target.workerEnv;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const ph = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const uatSql = async (query) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${target.uatRef}/database/query`, {
      method: "POST", headers: { authorization: `Bearer ${env.UAT_REFRESH_ACCESS_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`UAT answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  };
  const prodCount = async (table) => {
    const res = await fetch(`${base}/rest/v1/${table}?select=*&limit=0`, { headers: { ...ph, prefer: "count=exact" } });
    if (!res.ok) throw new Error(`production ${table} answered ${res.status}`);
    return Number((res.headers.get("content-range") ?? "").split("/")[1]);
  };
  let code = 0;
  try {
    console.log(`Target: UAT project ${target.uatRef} (source: production). ${COPY_TABLES.length} tables in the plan.`);
    const problems = coverageProblems(catalogFromRows(await uatSql(CATALOG_SQL)));
    if (problems.length && args.apply) { console.error(`REFUSED: the table list does not match UAT's schema: ${problems.slice(0, 5).join("; ")}`); code = 1; }
    else if (args.dryRun) {
      for (const p of problems) console.log(`WARNING (a real run would refuse): ${p}`);
      console.log("DRY RUN, nothing written. table: production rows -> UAT rows now");
      for (const e of COPY_TABLES) {
        const n = await prodCount(e.table);
        const u = await uatSql(`select count(*)::int as n from public.${e.table}`).then((r) => r[0].n, () => "absent");
        console.log(`  ${e.table}: ${n} -> ${u}${e.scrub ? "  (scrubbed)" : ""}`);
      }
    } else {
      const live = await (await fetch(`${base}/rest/v1/uat_refresh_runs?select=id,state,source&state=in.(queued,running)`, { headers: ph })).json();
      if (live.length) { console.error(`REFUSED: a run is already live (${live[0].source}, ${live[0].state}, ${live[0].id}). Stop it in the console first.`); code = 1; }
      else {
        // Inserted as 'running' so the cron never picks it up; this process drives it.
        const ins = await fetch(`${base}/rest/v1/uat_refresh_runs`, { method: "POST", headers: { ...ph, "content-type": "application/json", prefer: "return=representation" }, body: JSON.stringify({ source: "script", state: "running", started_at: new Date().toISOString() }) });
        if (!ins.ok) throw new Error(`could not record the run: ${ins.status} ${(await ins.text()).slice(0, 200)}`);
        console.log(`Run ${(await ins.json())[0].id} recorded. Copying...`);
        for (;;) {
          const line = await runUatRefreshTick(env, { budget: 1_000_000 });
          console.log(line);
          if (/refused|failed|skipped|no run waiting/.test(line)) { code = 1; break; }
          if (/: done,/.test(line)) break;
        }
      }
    }
  } catch (err) { console.error(`FAILED: ${err.message}`); code = 1; }
  await exitWith(code);
}
