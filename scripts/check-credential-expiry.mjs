// When does each Cloudflare token we hold die? (#cftkx)
//
//   node scripts/check-credential-expiry.mjs                # every environment whose file is here
//   node scripts/check-credential-expiry.mjs --env production
//
// Settings -> System status has a "Credential expiry" tile, but a page inside the
// app can only see the tokens the APP holds (CLOUDFLARE_ANALYTICS_TOKEN,
// CLOUDFLARE_WORKERS_DOMAIN_TOKEN). The two DEPLOY-side tokens, CLOUDFLARE_API_TOKEN
// and CLOUDFLARE_PURGE_TOKEN, live only in .env.deploy.<env> on the deploy machine,
// so this script is their check: run at release time, beside the advisory audit
// (docs/release-procedure.md). It asks Cloudflare with each token itself
// (/user/tokens/verify, or the account form), so it needs nothing new.
//
// It prints a variable NAME, a status and a date. NEVER a value.
// Exit 0: all well. Exit 1: a token is dead, or lapses within FAIL_DAYS.
// docs/decisions/2026-11-29-credential-expiry-warning.md.
import { existsSync } from "node:fs";
import { exitWith } from "./lib/exit.mjs";
import { ENVIRONMENTS, envFile, loadEnv, parseEnvArg } from "./lib/env.mjs";
import { FAIL_DAYS, WARN_DAYS, judgeOne, verifyToken } from "../src/lib/status/credentials.ts";

export const DEPLOY_TOKENS = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_PURGE_TOKEN", "CLOUDFLARE_ANALYTICS_TOKEN", "CLOUDFLARE_WORKERS_DOMAIN_TOKEN"];

const asked = process.argv.includes("--env") ? [parseEnvArg(process.argv.slice(2)).name] : ENVIRONMENTS.filter((e) => existsSync(envFile(e)));
if (!asked.length) {
  console.error("No .env.deploy.* file here. Run this from the main checkout, where the deploy files live.");
  process.exit(2);
}

const now = new Date();
let bad = 0;
const seen = new Map(); // same value in several files: ask once, say so (never print the value)
for (const name of asked) {
  const env = loadEnv(name);
  console.log(`\n${name} (${envFile(name)})`);
  for (const key of DEPLOY_TOKENS) {
    const value = env[key];
    if (!value) {
      console.log(`  ${key.padEnd(34)} not set`);
      continue;
    }
    let fact = seen.get(value)?.fact;
    const twin = seen.get(value)?.where;
    if (!fact) {
      fact = judgeOne(key, await verifyToken(value, env.CLOUDFLARE_ACCOUNT_ID), now);
      seen.set(value, { fact, where: `${name}/${key}` });
    }
    const when = fact.expiresOn ? `expires ${fact.expiresOn.slice(0, 10)} (${fact.daysLeft} days)` : fact.status === "active" ? "no expiry" : "";
    const verdict =
      fact.status !== "active" ? (fact.status === "unreachable" ? "NO ANSWER" : "DEAD")
      : fact.daysLeft !== null && fact.daysLeft <= FAIL_DAYS ? "LAPSING"
      : fact.daysLeft !== null && fact.daysLeft <= WARN_DAYS ? "soon"
      : "ok";
    if (verdict === "DEAD" || verdict === "LAPSING") bad++;
    const same = twin && twin !== `${name}/${key}` ? `  [same token as ${twin}]` : "";
    console.log(`  ${key.padEnd(34)} ${verdict.padEnd(9)} ${fact.status} ${when}${same}`);
  }
}
console.log(bad ? `\n${bad} token(s) dead or lapsing within ${FAIL_DAYS} days.` : `\nNo token dead or lapsing within ${FAIL_DAYS} days (warns from ${WARN_DAYS}).`);
await exitWith(bad ? 1 : 0);
