// #acctm t2: who owns each resource that should move to cooperjaidee09? READ ONLY. Changes no account, grant or secret and
// prints no secret. Output is private (account emails/org names): it goes to the terminal only, never into a committed file.
//   node scripts/check-account-owners.mjs
// One line per resource: `<resource>: <owner>` or `<resource>: NOT READABLE: <why>`. Exit 0 always; it reports.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";

const out = (name, text) => console.log(`${name.padEnd(34)} ${text}`);
const no = (name, why) => out(name, `NOT READABLE: ${why}`);
async function getJson(url, token) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const body = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, body };
}

// GitHub: gh is the only way, and it needs no token from us.
{
  const r = spawnSync("gh", ["repo", "view", "--json", "owner,nameWithOwner,isInOrganization"], { encoding: "utf8", shell: false });
  if (r.status === 0) { const j = JSON.parse(r.stdout); out("GitHub repository", `${j.nameWithOwner} (owner ${j.owner.login}${j.isInOrganization ? ", an organisation" : ", a personal account"})`); }
  else no("GitHub repository", "gh repo view failed (not signed in, or not in a clone)");
}

// Supabase: Management API. A token sees projects of every organisation its account belongs to.
const envs = [["dev (test)", "test"], ["UAT", "uat"], ["production", "production"]];
const cache = new Map();
for (const [label, name] of envs) {
  const res = `Supabase ${label}`;
  if (name !== "test" && !existsSync(`.env.deploy.${name}`)) { no(res, `.env.deploy.${name} is not in this checkout (gitignored; run from the main checkout)`); continue; }
  let env;
  try { env = loadEnv(name); } catch (e) { no(res, e.message); continue; }
  const token = env.SUPABASE_ACCESS_TOKEN;
  if (!token || !env.NEXT_PUBLIC_SUPABASE_URL) { no(res, "no SUPABASE_ACCESS_TOKEN or project URL for this environment"); continue; }
  const ref = projectRef(env);
  if (!cache.has(token)) {
    const p = await getJson("https://api.supabase.com/v1/projects", token);
    const o = await getJson("https://api.supabase.com/v1/organizations", token);
    cache.set(token, { p, o });
  }
  const { p, o } = cache.get(token);
  if (!p.ok) { no(res, `Management API answered ${p.status} for projects`); continue; }
  const proj = (p.body ?? []).find((x) => x.id === ref || x.ref === ref);
  if (!proj) { no(res, "token's account cannot see this project (so it is another account's)"); continue; }
  const org = (o.body ?? []).find((x) => x.id === proj.organization_id || x.slug === proj.organization_id || x.slug === proj.organization_slug);
  let owner = org ? `organisation "${org.name}"` : `organisation ${proj.organization_id ?? "?"}`;
  const slug = org?.slug ?? proj.organization_slug ?? proj.organization_id;
  const m = slug ? await getJson(`https://api.supabase.com/v1/organizations/${slug}/members`, token) : { ok: false };
  if (m.ok && Array.isArray(m.body)) {
    const owners = m.body.filter((x) => /owner/i.test(x.role_name ?? "")).map((x) => x.primary_email ?? x.username).filter(Boolean);
    if (owners.length) owner += `, owner(s): ${owners.join(", ")}`;
  } else owner += " (member list not readable)";
  out(res, owner);
}

// Cloudflare: the deploy token names its account; /accounts lists the ones it can reach.
{
  const name = "Cloudflare (zones, Workers, tunnel)";
  if (!existsSync(".env.deploy.production")) no(name, ".env.deploy.production is not in this checkout (run from the main checkout)");
  else {
    const env = loadEnv("production");
    const t = env.CLOUDFLARE_API_TOKEN;
    if (!t) no(name, "no CLOUDFLARE_API_TOKEN");
    else {
      const a = await getJson("https://api.cloudflare.com/client/v4/accounts", t);
      if (!a.ok) no(name, `Cloudflare answered ${a.status} for /accounts (token lacks account read)`);
      else {
        const mine = (a.body.result ?? []).filter((x) => !env.CLOUDFLARE_ACCOUNT_ID || x.id === env.CLOUDFLARE_ACCOUNT_ID);
        out(name, mine.length ? mine.map((x) => `account "${x.name}"`).join("; ") : "token sees no matching account");
        out("Cloudflare tunnel (lanna-care)", "NOT READABLE: tunnels need a token with Cloudflare Tunnel:Read; it lives in the account above, which the tunnel follows");
      }
    }
  }
}

no("Resend", "its API lists domains and keys but names no owning login");
no("Google Cloud (project, OAuth clients)", "gcloud is not installed here and no token in the repo can read project ownership");
await exitWith(0);
