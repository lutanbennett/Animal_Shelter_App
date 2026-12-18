// The PC refresh's target rule (#uatrf t9): the script writes UAT and nothing else. Pure, so it is tested without a network.
// docs/decisions/2026-12-18-uat-refresh-pc-script.md
import { UAT_REF_VAR, UAT_TOKEN_SECRET } from "../../worker/uat-refresh.mjs";

const REF = /^[a-z0-9]{20}$/;
const refOfUrl = (url) => /^https:\/\/([a-z0-9]{20})\.supabase\.co/.exec(url ?? "")?.[1] ?? null;

/**
 * Decide what the script may write. `prod` and `uat` are the merged env of each environment (loadEnv). Returns
 * { ok: true, workerEnv, uatRef } or { ok: false, problems }. Refuses unless: production names a project, UAT names a
 * different one, and the write token is present. The write ref is ALWAYS read from the UAT environment's own file, never typed.
 */
export function resolveTarget(prod, uat) {
  const problems = [];
  const prodRef = refOfUrl(prod.NEXT_PUBLIC_SUPABASE_URL);
  const uatRef = refOfUrl(uat?.NEXT_PUBLIC_SUPABASE_URL);
  if (!prodRef) problems.push("production's NEXT_PUBLIC_SUPABASE_URL is missing or is not a Supabase project");
  if (!uatRef) problems.push("UAT's NEXT_PUBLIC_SUPABASE_URL is missing or is not a Supabase project");
  if (prodRef && uatRef && prodRef === uatRef) problems.push("production and UAT name the same project: refusing to write");
  if (uatRef && !REF.test(uatRef)) problems.push("UAT's project ref is malformed");
  const token = prod[UAT_TOKEN_SECRET] || uat?.SUPABASE_ACCESS_TOKEN;
  if (!token) problems.push(`no UAT write token: set ${UAT_TOKEN_SECRET} in .env.deploy.production or SUPABASE_ACCESS_TOKEN in .env.deploy.uat`);
  if (!prod.SUPABASE_SERVICE_ROLE_KEY) problems.push("production's SUPABASE_SERVICE_ROLE_KEY is missing");
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    uatRef,
    workerEnv: { SUPABASE_URL: prod.NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: prod.SUPABASE_SERVICE_ROLE_KEY, [UAT_TOKEN_SECRET]: token, [UAT_REF_VAR]: uatRef },
  };
}

/** Only these flags exist. A target is never an argument: `--env`, `--ref`, `--url` are refused, so UAT cannot be re-aimed. */
export function parseArgs(argv) {
  const out = { dryRun: false, apply: false, problems: [] };
  for (const a of argv) {
    if (a === "--dry-run") out.dryRun = true;
    else if (a === "--apply") out.apply = true;
    else out.problems.push(`unknown argument ${a}: the target is always UAT and cannot be given`);
  }
  if (out.dryRun === out.apply) out.problems.push("give exactly one of --dry-run or --apply");
  return out;
}
