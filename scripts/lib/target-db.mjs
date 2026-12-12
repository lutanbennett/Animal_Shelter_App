// Is the database a script has been pointed at the one --env names? The loaders write, so a wrong file or a stray shell
// variable must be refused before the first request. UAT has had its own project since 2026-11-06
// (docs/decisions/2026-11-06-uat-own-database.md).
import { appEnvForSupabaseUrl } from "../../src/lib/app-env.ts";

export const LIVE_REF = "dbkodyyxxhtygxcxmfcu";

/** null when the url is the database `envName` names, otherwise the sentence to stop with. */
export function wrongDatabase(envName, url) {
  const [wears, name] = { test: ["dev", "test"], uat: ["uat", "UAT"], production: ["production", "live"] }[envName];
  // "production" is also what an unknown project wears, so live is pinned to its own ref as well.
  const right = Boolean(url) && appEnvForSupabaseUrl(url) === wears && (envName !== "production" || url.startsWith(`https://${LIVE_REF}.`));
  return right ? null : `NEXT_PUBLIC_SUPABASE_URL (${url ?? "not set"}) is not the ${name} database.`;
}
