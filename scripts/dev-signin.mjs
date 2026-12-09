// A signed-in browser session on DEV for one role, with no password handed to anyone:
//
//   node scripts/dev-signin.mjs <role> [--port N]     print the snippet that signs the browser in
//   node scripts/dev-signin.mjs --cards a,b [--port N] [--label x] the same, for a login holding EXACTLY these cards and nothing else.
//                                                      One login per card set PER PORT (or label): two streams with the same cards do not share a login.
//   ... add --shelter <key|id> to either form: the role (and login) is on that shelter instead of the default one
//   ... add --aal2 to either form: the session is then aal2 (a dev-only step-up, see scripts/lib/dev-aal2.mjs), so /platform
//                                                      and /admin/security can be pressed. The login is NOT given a role or card by it.
//   ... add --product-admin to either form (#dvpad): the login is also put on public.product_admins with a note saying what made it.
//                                                      Refused unless the project ref in use is the dev/test one (scripts/lib/product-admin-guard.mjs). --remove takes the row away.
//   node scripts/dev-signin.mjs --remove <role>        delete only that role's login (a roles.key, or a dev_signin_cards_<hash>_<port> key)
//   node scripts/dev-signin.mjs --remove --cards a,b [--port N]   delete only the login and throwaway role for those cards on that port
//   node scripts/dev-signin.mjs --remove <role> --clear-held   also delete the test clinic visits / bulk batches that login created, when those are all that hold it
//   node scripts/dev-signin.mjs --remove all           delete every dev-signin login (and card-scoped role), signing every stream out
//
// --cards (docs/card-walkthrough.md; docs/decisions/2026-10-22-card-walkthrough-generated.md): the cards are card keys from
// src/lib/permissions/cards.ts. The script makes one throwaway role per set of cards (key dev_signin_cards_<hash>_<port>), hands it the
// cards through set_role_cards(), and signs in a login holding only that role. No extras, so a
// card that silently leans on another card's permission fails for this login, not in front of a real person.

// <role> is a roles.key (admin, management, staff, volunteer, ...). The script keeps ONE disposable
// login per role (dev-signin-<role>@example.invalid, dev project only), gives it a fresh random
// password it never prints, signs in with it through the same cookie client the app uses, and prints
// a one-line snippet. Run the snippet in the browser pane's javascript_tool on http://localhost:<port>,
// then navigate: the session cookies are set, so the app sees a normal signed-in user.
//
// Why this and not the Google button: password sign-in never leaves the app, so the dev project's
// Redirect URLs (/auth/callback per port) are not involved. Why not DEV_TEST_USER_*: that account is
// a shared admin and reading its password is refused. The account is aal1 (password only), as in
// scripts/check-access-requests-card.mjs; pages that demand a second step will redirect to it.
// Cookies are per host, not per port, so the session is shared by every localhost port in that browser.
import { randomBytes } from "node:crypto";
import { describeShelter, shelterRefKind } from "./lib/shelter-ref.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { scriptShelterHeaders } from "./lib/shelter-env.mjs";
import { createHash } from "node:crypto";
import { loadCards } from "./lib/load-cards.mjs";
import { stepUpToAal2 } from "./lib/dev-aal2.mjs";
import { bail, runMain } from "./lib/exit.mjs";
import { productAdminRefusal, productAdminNote } from "./lib/product-admin-guard.mjs";

async function main() {

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const env = loadEnv("test");
if (projectRef(env) !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${projectRef(env)} is not the dev project`);

// #dvpad: --product-admin refuses before anything is written unless the project ref in use is on the allow-list.
if (process.argv.includes("--product-admin") && !process.argv.includes("--remove")) {
  const why = productAdminRefusal(projectRef(env));
  if (why) throw new Error(why);
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
// --shelter <key|id> (#dvshl): the login's role lives on THAT shelter instead of the default one DEV_SHELTER_ID names.
const shelterOpt = (() => {
  const i = process.argv.indexOf("--shelter");
  if (i < 0) return null;
  const v = process.argv[i + 1];
  if (!v || v.startsWith("--")) throw new Error("--shelter needs a shelter key, number or id (shelters.key, e.g. test-shelter-2)");
  return v;
})();
let targetShelter = null; // { id, key } when --shelter is given
if (shelterOpt) {
  const bare = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  // #shnum: a key, a number (shelters.shelter_number) or a uuid. Whichever was typed, say which shelter it landed on: a wrong digit is a real shelter.
  const kind = shelterRefKind(shelterOpt);
  const { data, error } = await bare.from("shelters").select("id, key, name, shelter_number").eq(kind === "uuid" ? "id" : kind === "number" ? "shelter_number" : "key", kind === "number" ? Number(shelterOpt) : shelterOpt).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`no shelter with ${kind} "${shelterOpt}"`);
  console.log(`Resolved --shelter ${shelterOpt} to ${describeShelter(data)} (${data.id}).`);
  targetShelter = data;
}
const service = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
  // The shelter header makes every row this script writes take the dev shelter (0390 default), so the per-shelter policies (0392) can see it.
  // With --shelter it names the target shelter instead, so nothing the script writes lands on the default one.
  global: { headers: targetShelter ? { "x-shelter-id": targetShelter.id } : scriptShelterHeaders(env) },
  auth: { autoRefreshToken: false, persistSession: false },
});
const PREFIX = "dev-signin-";
const DOMAIN = "@example.invalid";
const CARD_ROLE_PREFIX = "dev_signin_cards_";

async function allUsers() {
  const out = [];
  for (let page = 1; ; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    out.push(...data.users);
    if (data.users.length < 200) return out;
  }
}

// "Database error deleting user" says nothing. The usual cause is a row the login created (created_by, uploaded_by, ...)
// in a table whose foreign key to auth.users does not cascade, so name those tables and counts. It only reads.
// Dev-only test rows a login leaves behind that --clear-held may delete. Order matters: visits before the bulk batch they
// point at. Both are leaf tables (nothing references them), so deleting a throwaway login's rows takes nothing else with it.
// Any other table that holds the login stays a refusal that names it: that is real work, not test residue.
const CLEARABLE = ["clinic_visits", "bulk_appointments"];

async function whatHolds(userId, { raw = false } = {}) {
  const sql = `do $held$ declare r record; n int; out text = ''; begin
    for r in select c.conrelid::regclass::text t, a.attname col from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
      where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype not in ('c', 'n') loop
      execute format('select count(*) from %s where %I = %L', r.t, r.col, '${userId}') into n;
      if n > 0 then out = out || r.t || '.' || r.col || ' (' || n || ' row(s)); '; end if;
    end loop;
    raise exception 'HOLDS %', out; end $held$`;
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql }),
    });
    let msg = ""; try { msg = JSON.parse(await res.text()).message ?? ""; } catch {}
    const m = /HOLDS ([^\n]*)/.exec(msg);
    if (raw) return m ? m[1].trim() : "";
    return m && m[1].trim() ? `  still referenced by: ${m[1].trim()}\n  Those are dev rows this login created while you tested; delete or reassign them, then run --remove again.` : "  no foreign-key references found; the cause is something else (a trigger on auth.users?)";
  } catch (e) {
    return `  could not look up what holds it: ${e.message}`;
  }
}

const args = process.argv.slice(2);
// One throwaway role and login per card set PER CALLER (the port, or --label), so two streams asking for the same cards get two
// logins and neither re-keys the other's password. Key: dev_signin_cards_<hash>_<port|label>.
const optVal = (name) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null; };
const labelArg = optVal("--label");
const callerPort = optVal("--port") ?? (() => { try { return readFileSync(join(root, ".port"), "utf8").trim(); } catch { return null; } })();
const callerSuffix = (labelArg ?? callerPort ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16) + (targetShelter ? "_s" + targetShelter.id.slice(0, 6) : "");
if (args.includes("--label") && !labelArg) throw new Error("--label needs a value");
const cardRoleKey = (list) => CARD_ROLE_PREFIX + createHash("sha1").update([...new Set(list)].sort().join(",")).digest("hex").slice(0, 8) + (callerSuffix ? "_" + callerSuffix : "");
const loginEmail = (role) => `${PREFIX}${role.startsWith(CARD_ROLE_PREFIX) ? role.slice(CARD_ROLE_PREFIX.length) : role}${targetShelter && !role.startsWith(CARD_ROLE_PREFIX) ? "-s" + targetShelter.id.slice(0, 6) : ""}${DOMAIN}`.replace(/_/g, "-");
if (args.includes("--remove")) {
  // Other streams share this project and hold their own logins: removing is always by name, never a blanket sweep by default.
  const rmIdx = args.indexOf("--remove");
  const rmCards = args.indexOf("--cards");
  const named = args[rmIdx + 1] && !args[rmIdx + 1].startsWith("--") ? args[rmIdx + 1] : null;
  let target = null; // null = everything (only via "all")
  if (rmCards >= 0) {
    const list = (args[rmCards + 1] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
    if (!list.length) throw new Error("--cards needs a comma-separated list of card keys");
    target = cardRoleKey(list);
  } else if (named && named !== "all") target = named;
  else if (!named) throw new Error("--remove needs a role, --cards a,b, or the word all (all signs every other stream out)");
  const cardRoles = await service.from("roles").select("id, key").or(`key.like.${CARD_ROLE_PREFIX}%,key.like.dev_signin_admin_%`);
  if (cardRoles.error) throw cardRoles.error;
  // a throwaway Admin made by --shelter admin has its own key (see the sign-in half); removing "admin" on a shelter removes that one only
  // (any shelter: a throwaway is made wherever the shelter has no Admin, the default one included, #tj1rm)
  const roleTarget = target === "admin" ? "dev_signin_admin_" + callerSuffix : target;
  if (target) cardRoles.data = cardRoles.data.filter((r) => r.key === roleTarget);
  // A throwaway Admin is its shelter's only Admin link, and user_roles_keep_an_admin refuses to drop that one row at a time. Dropping the
  // role and the link in ONE statement block does not trip it (it is deferred to commit, and by then the role is gone), so do exactly that.
  for (const r of cardRoles.data.filter((x) => x.key.startsWith("dev_signin_admin_"))) {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: `delete from public.user_roles where role_id = '${r.id}'; delete from public.role_cards where role_id = '${r.id}'; delete from public.role_permissions where role_id = '${r.id}'; delete from public.roles where id = '${r.id}' and key like 'dev\_signin\_admin\_%';` }),
    });
    console.log(`${res.ok ? "removed" : "FAILED"} role ${r.key} and its login link${res.ok ? "" : ": " + (await res.text()).slice(0, 200)}`);
    if (res.ok) cardRoles.data = cardRoles.data.filter((x) => x.id !== r.id);
  }
  const wantEmail = target ? loginEmail(target) : null;
  const mine = (await allUsers()).filter((u) => u.email?.startsWith(PREFIX) && u.email.endsWith(DOMAIN) && (!wantEmail || u.email === wantEmail));
  for (const u of mine) {
    // #dvpad: the product-admin row goes with its login, on every removal path (the FK would cascade, but say so and do it first).
    { const { error: paErr } = await service.from("product_admins").delete().eq("user_id", u.id); if (paErr) console.log(`could not clear product_admins for ${u.email}: ${paErr.message}`); }
    // Archive first: the last-Admin guard (user_roles_keep_an_admin) only counts live rows, and this login is being deleted on purpose.
    await service.from("user_roles").update({ archived_at: new Date().toISOString() }).eq("user_id", u.id).is("archived_at", null);
    await service.from("user_roles").delete().eq("user_id", u.id);
    if (args.includes("--clear-held")) {
      // "table.col (n row(s)); ..." -> only when every holder is a CLEARABLE table, so nothing real is deleted on the way.
      const held = [...(await whatHolds(u.id, { raw: true })).matchAll(/(\S+)\.(\S+) \((\d+) row/g)].map((m) => ({ table: m[1], col: m[2] }));
      const other = held.filter((h) => !CLEARABLE.includes(h.table));
      if (other.length) console.log(`not clearing ${u.email}: also held by ${other.map((h) => h.table + "." + h.col).join(", ")}, which is not test residue`);
      else {
        for (const t of CLEARABLE) for (const h of held.filter((x) => x.table === t)) {
          const { error } = await service.from(t).delete().eq(h.col, u.id);
          console.log(`${error ? "FAILED clearing" : "cleared"} ${t}.${h.col} for ${u.email}${error ? `: ${error.message}` : ""}`);
        }
      }
    }
    const { error } = await service.auth.admin.deleteUser(u.id);
    console.log(`${error ? "FAILED" : "removed"} ${u.email}${error ? `: ${error.message}` : ""}`);
    if (error) console.log(await whatHolds(u.id));
  }
  // After the logins: a role with a login on it is refused deletion. role_cards and role_permissions go first, by hand.
  for (const r of cardRoles.data) {
    await service.from("role_cards").delete().eq("role_id", r.id);
    await service.from("role_permissions").delete().eq("role_id", r.id);
    const { error } = await service.from("roles").delete().eq("id", r.id);
    console.log(`${error ? "FAILED" : "removed"} role ${r.key}${error ? `: ${error.message}` : ""}`);
  }
  if (!mine.length && !cardRoles.data.length) console.log("nothing to remove");
  bail(0);
}

const portIdx = args.indexOf("--port");
const cardsIdx = args.indexOf("--cards");
const cardsArg = cardsIdx >= 0 ? args[cardsIdx + 1] : null;
if (cardsIdx >= 0 && (!cardsArg || cardsArg.startsWith("--"))) throw new Error("--cards needs a comma-separated list of card keys");
const positional = args.find((a, i) => !a.startsWith("--") && i !== (portIdx >= 0 ? portIdx + 1 : -1) && i !== (cardsIdx >= 0 ? cardsIdx + 1 : -1) && i !== (args.indexOf("--label") >= 0 ? args.indexOf("--label") + 1 : -1) && i !== (args.indexOf("--shelter") >= 0 ? args.indexOf("--shelter") + 1 : -1));
let role = positional;
if (cardsArg && positional) throw new Error("give a role or --cards, not both");
if (!role && !cardsArg) throw new Error("usage: node scripts/dev-signin.mjs <role> [--port N]   |   --cards a,b [--port N]   |   --remove");
const portArg = portIdx >= 0 ? args[portIdx + 1] : null;
const port = portArg ?? readFileSync(join(root, ".port"), "utf8").trim();

// #dsgnr: with no --shelter, the role is the one on the shelter DEV_SHELTER_ID names, which is the shelter the dev server sends and the
// browser shows. A bare key lookup matches one row per shelter since 0387 and died with PGRST116.
// #dvdup: the --cards path uses the same shelter. It is resolved before the --cards block so that block can write it and look up by it.
let defaultShelterId = null;
if (!targetShelter) {
  defaultShelterId = env.DEV_SHELTER_ID?.trim() || null;
  if (!defaultShelterId) throw new Error("DEV_SHELTER_ID is not set. Put the dev shelter's id in .env.local (worktree.mjs copies it into a new worktree), or pass --shelter <key|id>.");
  const { data: sh, error: shErr } = await service.from("shelters").select("id").eq("id", defaultShelterId).maybeSingle();
  if (shErr) throw new Error(`DEV_SHELTER_ID in .env.local is not a usable shelter id ("${defaultShelterId}"): ${shErr.message}`);
  if (!sh) throw new Error(`DEV_SHELTER_ID in .env.local names no shelter ("${defaultShelterId}"). Fix it, or pass --shelter <key|id>.`);
}
let cardKeys = null;
if (cardsArg) {
  const { CARD_KEYS, isCardKey } = await loadCards(root);
  cardKeys = [...new Set(cardsArg.split(",").map((k) => k.trim()).filter(Boolean))];
  const bad = cardKeys.filter((k) => !isCardKey(k));
  if (!cardKeys.length || bad.length) throw new Error(`not card keys: ${bad.join(", ") || "(none given)"}. Cards: ${CARD_KEYS.join(", ")}`);
  role = cardRoleKey(cardKeys);
  // The cards decide what the login can do. The role columns that once scoped it (opens_app, scope_*) were dropped by 0264.
  const { error: upErr } = await service.from("roles").upsert(
    { key: role, name: `Dev sign-in: ${cardKeys.join(", ")}`.slice(0, 120), kind: "custom", home_path: "/home", shelter_id: targetShelter?.id ?? defaultShelterId },
    // No ignoreDuplicates: a throwaway role made by an older run (who_and_where) is corrected on the next run.
    // TWO COLUMNS, AND DO NOT "TIDY" IT BACK TO "key". 0387 replaced roles' `unique (key)` with
    // `roles_shelter_key_key unique nulls not distinct (shelter_id, key)`, so a conflict target of
    // `key` alone matches no constraint and Postgres answers 42P10 ("there is no unique or exclusion
    // constraint matching the ON CONFLICT specification") — which is what broke every stream's
    // `--cards` login between 0387 landing and this fix (#dvsgn). The payload sets no shelter_id, so
    // it is null and NULLS NOT DISTINCT matches the existing row exactly as `key` used to; when part 5
    // of the tenancy programme starts filling shelter_id in, this target keeps working unchanged.
    { onConflict: "shelter_id,key" },
  );
  if (upErr) throw upErr;
  // #dvdup: by (shelter_id, key), the upsert's own conflict target. By key alone it matched the same throwaway key on another shelter
  // (a row made there before keys carried the _s<id6> suffix, 2026-11-19) and .single() died with PGRST116. That older row is left
  // alone: it is not on this shelter, nothing here reads it any more, and --remove --cards still removes it by key with this one.
  const { data: made, error: madeErr } = await service.from("roles").select("id").eq("key", role).eq("shelter_id", targetShelter?.id ?? defaultShelterId).single();
  if (madeErr) throw madeErr;
  const { error: setErr } = await service.rpc("set_role_cards", { p_role: made.id, p_cards: cardKeys });
  if (setErr) throw setErr;
}

// #tj1rm: the word "admin" on the command line means THIS SHELTER'S ADMIN, found by roles.is_admin (0275; every SQL function asks the
// flag since 0277), NEVER by the key "admin". A shelter may name its Admin role anything, and roles_one_admin_idx (0387) allows exactly
// one per shelter, so a key lookup that missed used to go on to make a throwaway and die on that index with a bare 23505.
// EVERY OTHER ROLE STAYS A KEY LOOKUP: only Admin is identified by a flag. Do not route other roles through this.
const roleShelterId = targetShelter?.id ?? defaultShelterId;
const shelterLabel = targetShelter ? `shelter "${targetShelter.key}"` : `the DEV_SHELTER_ID shelter (${defaultShelterId})`;
let roleRow = null;
if (role === "admin" && !cardKeys) {
  const { data, error } = await service.from("roles").select("id, key").eq("shelter_id", roleShelterId).eq("is_admin", true).maybeSingle();
  if (error) throw new Error(`could not read ${shelterLabel}'s Admin role (roles.is_admin): ${error.message}`);
  roleRow = data;
  if (!roleRow) {
    // Only a shelter with NO Admin at all gets a throwaway (roles are per shelter since 0401). Its key carries the port and shelter, so
    // --remove admin [--shelter X] --port N removes it and nothing real on the shelter is touched.
    const adminKey = "dev_signin_admin_" + callerSuffix;
    const up = await service.from("roles").upsert({ key: adminKey, name: "Dev sign-in: admin", kind: "custom", home_path: "/home", is_admin: true, shelter_id: roleShelterId }, { onConflict: "shelter_id,key" });
    if (up.error?.code === "23505") throw new Error(`${shelterLabel} had no Admin role when read, but making a throwaway one was refused as a second Admin (roles_one_admin_idx: one per shelter). Something made one meanwhile; run the command again and it will use that one.`);
    if (up.error) throw new Error(`${shelterLabel} has no Admin role, and making a throwaway "${adminKey}" failed: ${up.error.message}`);
    const { data: made, error: madeErr } = await service.from("roles").select("id, key").eq("key", adminKey).eq("shelter_id", roleShelterId).maybeSingle();
    if (madeErr || !made) throw new Error(`made the throwaway Admin "${adminKey}" on ${shelterLabel} but could not read it back${madeErr ? `: ${madeErr.message}` : ""}`);
    roleRow = made;
  } else if (roleRow.key !== "admin") console.error(`${shelterLabel}'s Admin role is keyed "${roleRow.key}"; signing in as that one (found by roles.is_admin).`);
} else {
  const { data, error } = await service.from("roles").select("id, key").eq("key", role).eq("shelter_id", roleShelterId).maybeSingle();
  if (error) throw new Error(`could not read role "${role}" on ${shelterLabel}: ${error.message}`);
  if (!data) {
    // dev-signin's own throwaways (dev_signin_*) are left out of the list: there are dozens on dev and they bury the real roles.
    const { data: keys } = await service.from("roles").select("key").eq("shelter_id", roleShelterId).not("key", "like", "dev\\_signin\\_%").order("key");
    throw new Error(`no role with key "${role}" on ${shelterLabel}. Its roles are: ${(keys ?? []).map((r) => r.key).join(", ") || "(none)"}. Use one of those, "admin" for its Admin whatever it is named, or --cards a,b.`);
  }
  roleRow = data;
}

const email = loginEmail(role);
const password = randomBytes(18).toString("base64url");
let user = (await allUsers()).find((u) => u.email === email);
if (user) {
  const { error } = await service.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  if (error) throw error;
} else {
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  user = data.user;
}
// Keep the row when the login already holds this role: user_roles_keep_an_admin refuses to delete a shelter's only Admin link, so a re-run
// on a throwaway Admin must not delete-and-reinsert. Every other role the login holds is cleared as before.
const keepRole = roleRow.id;
{ const { error: clearErr } = await service.from("user_roles").delete().eq("user_id", user.id).neq("role_id", keepRole); if (clearErr) throw clearErr; }
const alreadyHeld = (await service.from("user_roles").select("role_id").eq("user_id", user.id).eq("role_id", keepRole)).data?.length > 0;
// Always a direct link to the row found above. (A giveRole() by key fallback lived here; it was unreachable, since a shelter is always
// resolved or the script stops, and it would have re-asked by key the question the lookup above answers by flag.)
const { error: giveErr } = alreadyHeld ? { error: null } : await service.from("user_roles").insert({ user_id: user.id, role_id: roleRow.id });
if (giveErr) throw giveErr;

if (args.includes("--product-admin")) {
  const { error: paErr } = await service.from("product_admins").upsert({ user_id: user.id, added_by: user.id, note: productAdminNote(email) }, { onConflict: "user_id" });
  if (paErr) throw new Error(`could not make ${email} a product admin: ${paErr.message}`);
  console.error(`${email} is now on public.product_admins (dev/test only; --remove takes the row away with the login).`);
}

const jar = new Map();
const ssr = createServerClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  global: { headers: scriptShelterHeaders(env) },
  cookies: {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
  },
});
const { error: signErr } = await ssr.auth.signInWithPassword({ email, password });
if (signErr) throw signErr;
const wantAal2 = args.includes("--aal2");
if (wantAal2) await stepUpToAal2({ service, ssr, user, projectRef: projectRef(env) });

const sets = [...jar].map(([n, v]) => `document.cookie=${JSON.stringify(`${n}=${encodeURIComponent(v)}; path=/; max-age=3000; samesite=lax`)}`);
console.error(`${email} is ${wantAal2 ? "at aal2, " : ""}${cardKeys ? `holding only the cards ${cardKeys.join(", ")}` : `a ${role}`} on dev${targetShelter ? ` (shelter ${targetShelter.key})` : ""}. Run this in javascript_tool on http://localhost:${port}, then navigate to /my:`);
if (targetShelter) console.error(`The browser reads the shelter from the dev server, not the login: start it as  DEV_SHELTER_ID=${targetShelter.id} node scripts/worktree.mjs dev  (the shell value beats .env.local). Without --shelter the login is on the shelter DEV_SHELTER_ID names, which is the one the dev server already shows.`);
console.log(`${sets.join(";")};location.href="/my"`);
}
await runMain(main);
