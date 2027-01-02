// The x-shelter-id header for a script that calls Supabase as anon or as a login (#ujqr5). A script is not behind the
// Worker, so it sends the shelter itself. The value is configuration, never a default: unset sends nothing, and once
// Part 5's policies are on, nothing then reads nothing.
//   test (the dev project): DEV_SHELTER_ID, from .env.local or the shell; CI gets it from the repository variable
//     TEST_SHELTER_ID (.github/workflows/ci.yml).
//   uat / production: SHELTER_ID, from that environment's own file or the shell. The dev value never carries over,
//     because loadEnv layers .env.local under every environment.
// exit-ok: requireShelter exits after a fetch only once exitWith has closed the dispatcher and 200 ms have passed; exit 2 with no libuv assertion, measured 2026-12-17.
import { exitWith } from "./exit.mjs";

export const SHELTER_HEADER = "x-shelter-id";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function scriptShelterId(env, envName = "test") {
  const v = (envName === "test" ? env.DEV_SHELTER_ID : env.SHELTER_ID)?.trim();
  return v && UUID.test(v) ? v : null;
}

/** {} or { "x-shelter-id": uuid }, to spread into a headers object or supabase-js `global.headers`. */
export function scriptShelterHeaders(env, envName = "test") {
  const id = scriptShelterId(env, envName);
  return id ? { [SHELTER_HEADER]: id } : {};
}

/**
 * The same header for SQL sent through the Management API, which is not a request and so carries none: put this after
 * `begin;` and every insert that leaves shelter_id out is stamped by its column default (current_shelter_id(), 0390).
 * Throws when no shelter is set, because the inserts would then fail on not-null.
 */
export function scriptShelterSql(env, envName = "test") {
  const id = scriptShelterId(env, envName);
  if (!id) throw new Error(`${envName === "test" ? "DEV_SHELTER_ID" : "SHELTER_ID"} is not set (.env.local or the shell)`);
  return `select set_config('request.headers', '${JSON.stringify({ [SHELTER_HEADER]: id })}', true);`;
}

/**
 * For a script that reads and writes with supabase-js: every request to this environment's Supabase project carries the
 * shelter header from here on, whichever client or login sends it. Requests to anywhere else (the dev server) are untouched.
 */
export function sendShelterHeader(env, envName = "test") {
  const headers = scriptShelterHeaders(env, envName);
  const send = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    if (!String(input?.url ?? input).startsWith(env.NEXT_PUBLIC_SUPABASE_URL)) return send(input, init);
    const h = new Headers(init?.headers ?? input?.headers);
    for (const [k, v] of Object.entries(headers)) if (!h.has(k)) h.set(k, v);
    return send(input, { ...init, headers: h });
  };
}

const names = (envName) => (envName === "test" ? { id: "DEV_SHELTER_ID", key: "DEV_SHELTER_KEY" } : { id: "SHELTER_ID", key: "SHELTER_KEY" });

/** Every shelter in the environment's database: the Management API when there is a token, else REST with the service key (CI). */
export async function listShelters(env, fetchImpl = fetch) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const token = env.SUPABASE_ACCESS_TOKEN;
  const res = token && new URL(url).hostname.endsWith(".supabase.co")
    ? await fetchImpl(`https://api.supabase.com/v1/projects/${new URL(url).hostname.split(".")[0]}/database/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: "select id, key from public.shelters order by key" }),
      })
    : await fetchImpl(`${url}/rest/v1/shelters?select=id,key&order=key`, {
        headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
      });
  if (!res.ok) throw new Error(`could not read the shelters table (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

/**
 * Settle which shelter this run is for, and write its id back into env so scriptShelterId() / scriptShelterHeaders()
 * see it. The key wins over the id: the id is what goes stale after a refresh. An id or key the database does not hold
 * throws. Neither set: returns null and changes nothing (the callers say what they need).
 */
export async function resolveShelter(env, envName = "test", list = listShelters) {
  const n = names(envName);
  const key = env[n.key]?.trim();
  const id = env[n.id]?.trim();
  if (!key && !id) return null;
  const shelters = await list(env);
  const found = key ? shelters.find((s) => s.key === key) : shelters.find((s) => s.id.toLowerCase() === id.toLowerCase());
  if (!found) {
    const have = shelters.map((s) => s.key).join(", ") || "none";
    throw new Error(
      `Unknown shelter: ${key ? `${n.key}=${key}` : `${n.id}=${id}`} is not in the ${envName} database (shelter keys there: ${have}). ` +
        `Nothing was read or written. Set ${n.key} to one of those keys.`,
    );
  }
  if (key && id && id.toLowerCase() !== found.id.toLowerCase())
    console.error(`note: ${n.id}=${id} is ignored; ${n.key}=${key} is ${found.id} in the ${envName} database.`);
  env[n.id] = found.id;
  return found.id;
}

/** resolveShelter for a script's top level: says why on stderr and ends the run with exit 2. */
export async function requireShelter(env, envName = "test") {
  try {
    return await resolveShelter(env, envName);
  } catch (e) {
    console.error(e.message);
    await exitWith(2);
    // A script must not carry on, and process.exit() straight after a fetch crashes libuv on Windows (lib/exit.mjs):
    // give the closed socket a moment first.
    await new Promise((r) => setTimeout(r, 200));
    process.exit(2);
  }
}
