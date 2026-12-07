// The read-only demo shelter a visitor can look round (#trial; docs/decisions/2026-12-07-demo-shelter-access.md).
//
//   node scripts/demo-shelter.mjs --env test                dry run: says what exists and what it would do
//   node scripts/demo-shelter.mjs --env test --apply        make or repair it (safe to run again)
//   node scripts/demo-shelter.mjs --env test --apply --refresh   also delete the sample rows and seed them again (dates move to today)
//
// It makes: the shelter keyed `demo` (public website off), the invented sample set (scripts/lib/trial-sample-content.mjs, the same
// one a trial shelter gets: no real animal, person or photograph), one role holding VIEW cards only, and one guest login that holds
// that role and nothing else. The guest's password is random and never kept: the app signs a visitor in with a one-use token
// (src/lib/auth/demo-guest.ts). Access is decided by the cards, like every other login.
//
// Not done here: the web address. In the product console, give the shelter the address demo.<platform host>.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parseEnvArg } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { connect, lit, NEVER_WIPED } from "./lib/trial-shelter.mjs";
import { KEEP_TABLES } from "./lib/keep-and-clear.mjs";
import { sampleContent } from "./lib/trial-sample-content.mjs";
import { loadEnv } from "./lib/env.mjs";

const KEY = "demo";
const ROLE_KEY = "demo_visitor";
const EMAIL = "demo-guest@example.invalid"; // the same string as DEMO_GUEST_EMAIL in src/lib/auth/demo-guest-email.ts
// View cards only. A card added here must grant no write: re-run scripts/check-demo-guest.mjs.
const CARDS = ["view_residents", "view_medical", "view_contacts", "dashboard", "view_health_schedule"];

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const apply = rest.includes("--apply");
const refresh = rest.includes("--refresh");

async function main() {
  if (!process.argv.includes("--env")) {
    console.error("Name the environment: --env test|uat|production.");
    return 2;
  }
  const { ref, q: query } = connect(envName);
  const q = (sql) => query(sql, !apply); // the helper reads only unless told otherwise
  const one = async (sql) => (await q(sql))[0];
  const found = await one(`select id from public.shelters where key = ${lit(KEY)}`);
  console.log(`${apply ? "APPLY" : "Dry run"} on ${envName} (project ${ref}). Demo shelter: ${found ? found.id : "does not exist yet"}.`);
  if (!apply) {
    console.log(`Would ensure: shelter "${KEY}", the sample set${refresh ? " (wiped and seeded again)" : ""}, a role holding ${CARDS.join(", ")}, and the login ${EMAIL}.`);
    return 0;
  }

  await q(`insert into public.shelters (key, name, display_name, short_name, shelter_number, public_site)
    select ${lit(KEY)}, 'Demo Shelter', 'Demo Shelter', 'Demo', (select max(shelter_number) + 1 from public.shelters), 'off'
    where not exists (select 1 from public.shelters where key = ${lit(KEY)})`);
  const S = (await one(`select id from public.shelters where key = ${lit(KEY)}`)).id;
  const scoped = `select set_config('request.headers', ${lit(JSON.stringify({ "x-shelter-id": S }))}, true);`;

  const seeded = (await one(`select count(*)::int n from public.trial_sample_rows where shelter_id = ${lit(S)}`)).n;
  if (!seeded || refresh) {
    const skip = `array[${[...KEEP_TABLES, ...NEVER_WIPED].map(lit).join(",")}]::text[]`;
    // trial_seed_sample_core seeds only a shelter flagged as a trial, so the flag is up for this one transaction and down again:
    // the demo is not a trial and must not get a trial's expiry notice, retire press or wipe buttons.
    // The wipe keeps the sample zone and enclosures (a real trial may be using them); here nobody is, so they go too.
    const wipe = seeded
      ? `select public.trial_wipe_sample_run(${lit(S)});
         delete from public.enclosures where shelter_id = ${lit(S)};
         delete from public.zones where shelter_id = ${lit(S)};
         delete from public.trial_sample_rows where shelter_id = ${lit(S)};`
      : "";
    await q(`begin; ${scoped}
      update public.shelters set is_trial = true where id = ${lit(S)};
      ${wipe}
      select * from public.trial_seed_sample_core(${lit(S)}, ${lit(JSON.stringify(sampleContent()))}::jsonb, ${skip});
      update public.shelters set is_trial = false where id = ${lit(S)};
      commit;`);
    console.log(seeded ? "sample set replaced" : "sample set seeded");
  }

  await q(`begin; ${scoped}
    insert into public.roles (key, name, kind, home_path, shelter_id)
      values (${lit(ROLE_KEY)}, 'Visitor', 'custom', '/home', ${lit(S)}) on conflict (shelter_id, key) do nothing;
    select public.set_role_cards((select id from public.roles where shelter_id = ${lit(S)} and key = ${lit(ROLE_KEY)}),
      array[${CARDS.map(lit).join(",")}]::text[]);
    commit;`);

  const env = loadEnv(envName);
  const service = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { "x-shelter-id": S } },
  });
  let userId = (await one(`select id from auth.users where email = ${lit(EMAIL)}`))?.id;
  if (!userId) {
    const { data, error } = await service.auth.admin.createUser({ email: EMAIL, password: randomBytes(24).toString("base64url"), email_confirm: true });
    if (error) throw error;
    userId = data.user.id;
  }
  const roleId = (await one(`select id from public.roles where shelter_id = ${lit(S)} and key = ${lit(ROLE_KEY)}`)).id;
  // Exactly one role, anywhere: whatever else this login was given is taken away.
  await q(`begin; ${scoped}
    delete from public.user_roles where user_id = ${lit(userId)} and role_id <> ${lit(roleId)};
    insert into public.user_roles (user_id, role_id) select ${lit(userId)}, ${lit(roleId)}
      where not exists (select 1 from public.user_roles where user_id = ${lit(userId)} and role_id = ${lit(roleId)});
    commit;`);

  console.log(`demo shelter ready: DEV_SHELTER_ID=${S}\nGuest login: ${EMAIL}, cards: ${CARDS.join(", ")}`);
  return 0;
}

exitWith(await main());
