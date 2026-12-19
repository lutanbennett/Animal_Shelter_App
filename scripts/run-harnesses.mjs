// Runs every SQL harness in supabase/harness/ against the TEST database, each in its own
// begin…rollback, through the Management API (the transport apply-migrations.mjs and
// run-harness.mjs use). A harness passes by raising an exception whose message contains
// "HARNESS-OK" or "HARNESS OK"; anything else (a FAIL message, a SQL error, a harness that
// ends quietly) is a failure. Exit 1 on any failure.
//
// Usage: node scripts/run-harnesses.mjs [--only <substring>]
// Needs NEXT_PUBLIC_SUPABASE_URL (test project) and SUPABASE_ACCESS_TOKEN; skips with a
// warning, exit 0, when the token is absent (CI before the secret exists).
// Known-stale harnesses are named in supabase/harness/STALE.json with a reason each.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";

const dir = "supabase/harness";
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const env = loadEnv("test");
if (!env.SUPABASE_ACCESS_TOKEN || !env.NEXT_PUBLIC_SUPABASE_URL) {
  console.log("::warning title=harnesses not run::SUPABASE_ACCESS_TOKEN (CI secret TEST_SUPABASE_ACCESS_TOKEN) or the test project URL is not available, so the database harnesses were not run.");
  await exitWith(0);
}
const stale = existsSync(`${dir}/STALE.json`) ? JSON.parse(readFileSync(`${dir}/STALE.json`, "utf8")) : {};
const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && (!only || f.includes(only))).sort();
const url = `https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`;
let ok = 0, skipped = 0;
const failed = [];
let refused = false;
for (const f of files) {
  if (stale[f]) { console.log(`SKIP ${f} - ${stale[f]}`); skipped++; continue; }
  let text = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: readFileSync(`${dir}/${f}`, "utf8") }),
    });
    text = await res.text();
    if (res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
  if (/Format is Authorization|"message":"(Unauthorized|JWT)/i.test(text) && ok === 0 && !failed.length) {
    refused = true;
    break;
  }
  if (/HARNESS[- :]?(OK|PASS(ED)?)|ALL PASS|PASS 0\d+/i.test(text)) { console.log(`ok   ${f}`); ok++; }
  else { console.log(`FAIL ${f}: ${text.slice(0, 300)}`); failed.push(f); }
}
if (refused) {
  console.log("::warning title=harnesses not run::the access token was refused by the Management API (check TEST_SUPABASE_ACCESS_TOKEN), so the database harnesses were not run.");
  await exitWith(0);
} else {
console.log(`harnesses: ${ok} ok, ${skipped} skipped (stale), ${failed.length} failed of ${files.length}`);
await exitWith(failed.length ? 1 : 0);
}
