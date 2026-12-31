#!/usr/bin/env node
// exit-ok: its usage exit runs before any await
/**
 * Fill the platform wording review queue (#y1dqu t5). deploy.mjs does this after every upload; this is for running it by hand.
 *
 *   node scripts/fill-platform-wording.mjs                       the dev database
 *   node scripts/fill-platform-wording.mjs --env production      (--env uat too)
 *   node scripts/fill-platform-wording.mjs --dry-run             say what would change, write nothing
 */
import { loadEnv, parseEnvArg } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { fillPlatformWording, summary } from "./lib/platform-wording.mjs";

const { name, rest } = parseEnvArg(process.argv.slice(2));
const dryRun = rest.includes("--dry-run");
const env = loadEnv(name);
const wrong = wrongDatabase(name, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error(wrong ?? "SUPABASE_SERVICE_ROLE_KEY is not set.");
  process.exit(2);
}
console.log(summary(await fillPlatformWording({ url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY, dryRun }), dryRun));
