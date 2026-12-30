// The catalogue lint multi-tenancy must ship with (docs/decisions/2026-11-13-tenancy-catalogue-lint.md).
//
// Pure functions: rows in, findings out, so the unit test needs no database.
//
// Why it exists (docs/decisions/2026-10-09-multi-tenancy-spike.md): on Supabase `postgres` has BYPASSRLS, so a view
// that is not security_invoker, and a security definer function, both skip every row-level policy, including the
// tenant one. Postgres cannot default an object's owner, so a migration that forgets is back to BYPASSRLS silently.

// Survivors, by NAME, each with its reason in checkable terms (the shape check-thai-dictionary.mjs uses for its own
// allow-lists). A name that no longer exists in the catalogue is reported STALE, so an entry cannot outlive its object.
export const ALLOWED = {
  "function:public.product_admin_clear_uat_refresh_history": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0621, #uatch): the UAT refresh log is not tenant data (no shelter_id, one log for the whole deployment). Answers only when is_product_admin() and aal2; deletes finished runs except the newest, never touches UAT data.",
  },
  "table:public.shelter_waiting_daily": {
    reason:
      "No policy and no right for anon or authenticated, on purpose (0588, #dhlth): no login reads or writes it directly. Only service_role (record_waiting_totals) and the three definer functions that read it reach it, each gated on is_product_admin() or is_admin(). A definer_all policy would be the only policy on it and buys nothing.",
  },
  "function:public.product_admin_shelter_figures": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0672, 0673, #dhlth): counts across every shelter, which the tenant policies exist to stop, and answers only when is_product_admin() is true. Returns TABLE(shelter_id, figure, week, n): keys, dates and whole numbers, no name, amount or record id.",
  },
  "function:public.product_admin_waiting_counts": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0588, #dhlth): reads private.waiting_counts_for() (postgres-owned, granted to nobody) for every shelter, and answers only when is_product_admin() is true. Returns TABLE(shelter_id, queue, waiting): a key and a whole number, no row.",
  },
  "function:public.product_admin_waiting_history": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0588, #dhlth): reads shelter_waiting_daily, which has RLS on and no policy for any login, across every shelter, only when is_product_admin() is true. Returns shelter, day and total.",
  },
  "function:public.waiting_history": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0588, #dhlth): reads shelter_waiting_daily (RLS on, no policy for any login) for current_shelter_id() only, and only when is_admin() is true. Returns day and total.",
  },
  "function:public.waiting_counts": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0585, #rvhub): a count past RLS is the whole point of the review hub. It returns a queue key and a whole number and nothing else (TABLE(queue text, waiting integer)), for the caller's own shelter only (current_shelter_id()), and only when has_permission('hub.waiting') holds. docs/decisions/2026-12-20-review-hub-shape.md section 4.",
  },
  "function:private.waiting_counts_for": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0585, #rvhub): the internal counts for one shelter, granted to nobody (revoke all from public, anon, authenticated), so no login can name a shelter. Its only caller is public.waiting_counts(), which passes current_shelter_id(); #dhlth reads it per shelter. docs/decisions/2026-12-20-review-hub-shape.md section 4.",
  },
  "function:public.delivery_money": {
    reason:
      "NOT left on postgres: owned by rls_definer, set by 0530_bill_receiving.sql. 0531 replaces the body with create or replace, which keeps the owner, and was already applied to dev when this check asked, so it is not edited.",
  },
  "view:private.translation_queue": {
    reason:
      "LEFT ON POSTGRES ON PURPOSE (0522, #trsav): it names the record a string belongs to — the resident, the website page, the maintenance job — by subquery, so that 0263's works_with_translations() gate can let a translations-only login see WHICH record a string belongs to without being able to read the record. Owned by rls_definer those subqueries would run under the caller's own card policies and record_label would be null for every resident row. The tenant filter it would otherwise have skipped is in its own body instead, in shelter_scope_select's own words: `where t.shelter_id = current_shelter_id() or (t.shelter_id is null and t.table_name = 'platform_content') or is_trusted_caller()`. Checkable by reading the last three lines of 0522, and by scripts/check-production.mjs translations-by-shelter, which asks the view as one shelter and fails if it returns another shelter\'s row.",
  },
  "function:public.product_admin_clear_shelter_google": {
    reason:
      "NOT left on postgres: owned by rls_definer, but set ONE FILE LATER, in 0458_clear_shelter_google_owner.sql, because 0457 was already applied to dev when this check asked and an applied file is never edited (#sg4lz, docs/decisions/2026-12-01-clear-closed-shelter-google.md). supabase/harness/clear_shelter_google.sql runs it after 0458. Gated by is_product_admin() and aal2.",
  },
  "table:public.front_door_handoffs": {
    reason:
      "the one-time handoff tokens (0475, #sgnwf step 4): RLS on, NO policy and NO right for anon or authenticated, so no login reaches it under any owner; only service_role runs handoff_mint/handoff_redeem/handoff_purge (security invoker, service_role-only). A definer_all policy would be the only policy on it and buys nothing; 0475 is already applied to dev and an applied file is never edited. supabase/harness/0475_handoff_harness.sql asserts a login can neither read it nor run the functions (docs/decisions/2026-12-03-front-door-handoff-schema.md).",
  },
  "table:public.trial_export_log": {
    reason:
      "the record that shelter-export.mjs exported a shelter (0485, #noscr): RLS on, NO policy and NO right for anon or authenticated, so no login reaches it under any owner; only service_role (the export script) and the two sample-wipe presses read or write it. Its column is subject_shelter_id, not shelter_id, on purpose. A definer_all policy would only be a policy nothing uses.",
  },
  "table:public.shelter_export_requests": {
    reason:
      "the request for a shelter's export (0487, #noscr): RLS on, NO policy and NO right for anon or authenticated, so no login reaches it under any owner; only service_role (the Pi export job) and the two product-admin functions read or write it. Its column is subject_shelter_id, not shelter_id, on purpose. A definer_all policy would only be a policy nothing uses.",
  },
  "function:public.product_admin_request_shelter_export": {
    reason:
      "NOT re-owned, on purpose (0487, #noscr): it writes shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated by is_product_admin() and aal2.",
  },
  "function:public.product_admin_shelter_exports": {
    reason:
      "NOT re-owned, on purpose (0495): it uses shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated as docs/hard-coded-security-registry.json says.",
  },
  "function:public.product_admin_shelter_export_file": {
    reason:
      "NOT re-owned, on purpose (0495): it uses shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated as docs/hard-coded-security-registry.json says.",
  },
  "function:public.product_admin_set_shelter_export_link": {
    reason:
      "NOT re-owned, on purpose (0495): it uses shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated as docs/hard-coded-security-registry.json says.",
  },
  "function:public.shelter_export_link_files": {
    reason:
      "NOT re-owned, on purpose (0495): it uses shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated as docs/hard-coded-security-registry.json says.",
  },
  "function:public.shelter_export_link_claim": {
    reason:
      "NOT re-owned, on purpose (0495): it uses shelter_export_requests, which has row security and NO policy, and rls_definer does not bypass that. Gated as docs/hard-coded-security-registry.json says.",
  },
  "function:public.product_admin_shelter_export_requests": {
    reason:
      "NOT re-owned, on purpose (0487, #noscr): it reads shelter_export_requests, which has row security and NO policy. Gated by is_product_admin(); returns only the one shelter's rows.",
  },
  "function:public.product_admin_count_shelter_removal": {
    reason:
      "NOT re-owned, on purpose (0488, #noscr): it must delete one closed shelter's rows from every table carrying shelter_id, which only an owner that bypasses row security can do for tables that have no delete policy for a console login. Gated by is_product_admin() and aal2, refuses lanna and an open shelter, and every statement is scoped by shelter_id = the one shelter named.",
  },
  "function:public.product_admin_remove_shelter": {
    reason:
      "NOT re-owned, on purpose (0488, #noscr): it must delete one closed shelter's rows from every table carrying shelter_id, which only an owner that bypasses row security can do for tables that have no delete policy for a console login. Gated by is_product_admin() and aal2, refuses lanna and an open shelter, and every statement is scoped by shelter_id = the one shelter named.",
  },
  "function:public.product_admin_count_trial_sample_wipe": {
    reason:
      "NOT re-owned, on purpose (0485, #noscr): it reads trial_sample_rows and trial_export_log, which have row security and NO policy, and rls_definer does not bypass that, so under rls_definer it would see an empty registry and refuse. Gated by is_product_admin() and aal2; every statement is scoped by shelter_id = the one trial shelter named.",
  },
  "function:public.product_admin_wipe_trial_sample": {
    reason:
      "NOT re-owned, on purpose (0485, #noscr): the same reason as product_admin_count_trial_sample_wipe, which it sits beside. Gated by is_product_admin() and aal2, and refuses without a recorded export of that shelter.",
  },
  "table:public.trial_sample_rows": {
    reason:
      "the trial sample registry (0452, #sndpt): RLS on, NO policy and NO right for anon or authenticated, so no login reaches it under any owner; only the operator scripts (Management API) and nothing else read it. A definer_all policy would be the only policy on it and buys nothing; supabase/harness/trial_sample_rows.sql asserts no grants and no policy (docs/decisions/2026-11-29-trial-shelters-wipes.md).",
  },
  "function:private.approved_translations": {
    reason:
      "created by 0056 and moved to private by 0082, so it is not new: 0493 only changes the jsonb it builds. It returns APPROVED translation text of one row, for the public_* views only, and is granted to anon exactly as before. Owner stays postgres as it has been since 0056.",
  },
  "view:private.app_users": {
    reason:
      "joins auth.users, which has RLS on and no policies, and `postgres` cannot add one (Supabase owns `auth`); " +
      "a re-owned role reads 0 rows. Stays owned by postgres and takes the tenant filter by hand in its join to user_roles " +
      "(multi-tenancy spike, 'What fought back' 2).",
  },
  "function:public.approve_platform_translation": {
    reason:
      "NOT re-owned, on purpose (0477, #ptxlq): it writes a translations row whose shelter_id is NULL, and 0476's shelter_scope_update lets only a product administrator write that row, so under rls_definer it would refuse the card holder it exists for. Gated by has_permission('translations.product') (card approve_product_translations) and touches table_name = 'platform_content' rows only (docs/decisions/2026-12-04-product-translation-app.md; supabase/harness/approve_platform_translation.sql).",
  },
  "function:public.clear_platform_translation": {
    reason:
      "NOT re-owned, on purpose (0477, #ptxlq): the same reason as approve_platform_translation, which it sits beside. Gated by has_permission('translations.product') and touches table_name = 'platform_content' rows only.",
  },
  "function:public.upload_uploader_names": {
    reason:
      "reads private.app_users, a postgres-owned view over auth.users that a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. That view already limits a login to its own shelter (0395); the function is gated by the upload-type cards and returns id and display name only (0595; docs/decisions/2026-12-21-uploader-names.md).",
  },
  "function:public.file_uploader_names": {
    reason:
      "reads private.app_users, a postgres-owned view over auth.users that a re-owned role is refused (42501), so it stays owned by postgres, as upload_uploader_names does. That view already limits a login to its own shelter (0395); the function is gated by files.browse (read) and returns id and display name only (0596; docs/decisions/2026-12-21-management-names-reader.md).",
  },
  "function:public.product_admin_login_exists": {
    reason:
      "reads auth.users, which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-19-product-admin-state-schema.md).",
  },
  "function:public.product_admin_people": {
    reason:
      "reads auth.users, which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-19-product-admin-state-schema.md).",
  },
  "function:public.product_admin_link_shelter_admin_by_email": {
    reason:
      "reads auth.users, which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-19-product-admin-state-schema.md).",
  },
  "function:public.product_admin_add_by_email": {
    reason:
      "reads auth.users, which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-19-product-admin-state-schema.md).",
  },
  "function:public.product_admin_access_elsewhere": {
    reason:
      "counts, for each login in p_shelter, the OTHER shelters where it holds a live main role, so it must read user_roles across shelters; owned by rls_definer the restrictive shelter policy would hide every other shelter and the count would always be 0. Returns user_id and a count only, never a shelter id or name. Gated by is_product_admin() and aal2 in its body, like 0438 (0444; docs/decisions/2026-11-26-shelter-membership-console.md).",
  },
  "function:public.product_admin_shelter_access": {
    reason:
      "reads auth.users (left join, for each login email), which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does (0438 line 14, precedents 0417 and 0425). Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_access_add": {
    reason:
      "reads auth.users (looks the email up to find the login), which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does (0438 line 14, precedents 0417 and 0425). Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_shelter_roles": {
    reason:
      "reads public.roles / user_roles with no shelter header set, so under rls_definer (a member of authenticated) the restrictive shelter_scope_select policy hides every shelter but the console's own: measured on dev 2026-11-25, shelter_roles returned 0 rows (1 under postgres) and access_set_role failed with \"no such role in this shelter\". Stays owned by postgres; re-owning needs a body change that sets the shelter header, as 0436 does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_access_would_lock_out": {
    reason:
      "reads public.roles / user_roles with no shelter header set, so under rls_definer (a member of authenticated) the restrictive shelter_scope_select policy hides every shelter but the console's own: measured on dev 2026-11-25, shelter_roles returned 0 rows (1 under postgres) and access_set_role failed with \"no such role in this shelter\". Stays owned by postgres; re-owning needs a body change that sets the shelter header, as 0436 does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_access_set_role": {
    reason:
      "reads public.roles / user_roles with no shelter header set, so under rls_definer (a member of authenticated) the restrictive shelter_scope_select policy hides every shelter but the console's own: measured on dev 2026-11-25, shelter_roles returned 0 rows (1 under postgres) and access_set_role failed with \"no such role in this shelter\". Stays owned by postgres; re-owning needs a body change that sets the shelter header, as 0436 does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_access_remove": {
    reason:
      "reads public.roles / user_roles with no shelter header set, so under rls_definer (a member of authenticated) the restrictive shelter_scope_select policy hides every shelter but the console's own: measured on dev 2026-11-25, shelter_roles returned 0 rows (1 under postgres) and access_set_role failed with \"no such role in this shelter\". Stays owned by postgres; re-owning needs a body change that sets the shelter header, as 0436 does. Gated by is_product_admin() and aal2 (docs/decisions/2026-11-25-tenancy-catalogue-seven.md).",
  },
  "function:public.product_admin_permit_first_login": {
    reason:
      "reads auth.users, which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does (0425 line 67, precedents 0417 and 0370). Re-owning it would break first login (docs/decisions/2026-11-21-tenancy-catalogue-flags.md).",
  },
  "function:public.product_admin_platform_card_holders": {
    reason:
      "reads auth.users, which a re-owned role is refused, so it stays owned by postgres (0425's precedent). platform_card_holders and platform_cards have no shelter_id. Gated by is_product_admin() (0669, docs/decisions/2026-12-30-platform-cards-and-wording-queue.md).",
  },
  "function:public.product_admin_give_platform_card": {
    reason:
      "reads auth.users, which a re-owned role is refused, so it stays owned by postgres (0425's precedent). platform_card_holders and platform_cards have no shelter_id. Gated by is_product_admin() (0669, docs/decisions/2026-12-30-platform-cards-and-wording-queue.md).",
  },
  "function:public.product_admin_set_platform_content": {
    reason:
      "writes public.platform_content, whose only policy is `platform_content_public_view` (for select to rls_definer), so under rls_definer " +
      "(nobypassrls, not the table's owner) its insert/update would be refused by row-level security. The table has no shelter_id (0441 line 5: " +
      "the product site has no shelter), so there is no tenant filter for the postgres owner to bypass. Gated by is_product_admin() and aal2 " +
      "(docs/decisions/2026-11-26-tenancy-catalogue-gate.md).",
  },
  "function:public.product_admin_delete_platform_content": {
    reason:
      "deletes from public.platform_content, whose only policy is `platform_content_public_view` (for select to rls_definer), so under " +
      "rls_definer its delete would match 0 rows. The table has no shelter_id (0441 line 5), so there is no tenant filter to bypass. Gated by " +
      "is_product_admin() and aal2 (docs/decisions/2026-11-26-tenancy-catalogue-gate.md).",
  },
  "table:public.platform_content": {
    reason:
      "has no shelter_id and no tenant policy to bypass; its one view, public_platform_content, is owned by rls_definer and reads it through " +
      "its own `platform_content_public_view` policy (for select to rls_definer using (true)), so the blank-page failure definer_all guards " +
      "against cannot happen to it. Its writers are the two product_admin_*_platform_content functions above, owned by postgres " +
      "(docs/decisions/2026-11-26-tenancy-catalogue-gate.md).",
  },
  "function:public.product_admin_save_platform_cost": {
    reason:
      "writes platform_costs, whose only policy is for select to rls_definer, so under rls_definer the write would be refused. No shelter_id, so there is no tenant filter to bypass. Gated by is_product_admin() and aal2 (docs/decisions/2026-12-08-spending-tally.md).",
  },
  "function:public.product_admin_delete_platform_cost": {
    reason:
      "deletes from platform_costs, whose only policy is for select to rls_definer, so under rls_definer the write would be refused. No shelter_id, so there is no tenant filter to bypass. Gated by is_product_admin() and aal2 (docs/decisions/2026-12-08-spending-tally.md).",
  },
  "table:public.countries": {
    reason:
      "no shelter_id: a country is shared by every shelter in it (0607). Read through shelter_region() and the product_admin_countries() function; written only by the product_admin_* country functions (docs/decisions/2026-12-23-country-settings.md).",
  },
  "table:public.platform_costs": {
    reason:
      "no shelter_id and no tenant policy to bypass; read only through public_platform_costs (owned by rls_definer) and its own select policy; written only by the product_admin_*_platform_cost functions (docs/decisions/2026-12-08-spending-tally.md).",
  },
  "table:public.platform_cost_rates": {
    reason:
      "no shelter_id and no tenant policy to bypass; read only through public_platform_costs (owned by rls_definer) and its own select policy; written only by the product_admin_*_platform_cost functions (docs/decisions/2026-12-08-spending-tally.md).",
  },
  "function:public.login_display_name": {
    reason:
      "reads auth.users (RLS on, no policy; postgres cannot add one), so a re-owned role reads 0 rows. Stays owned by postgres; " +
      "it must take the tenant filter by hand when the tenancy build lands (docs/decisions/2026-11-14-tenancy-reown.md).",
  },
  "function:public.bill_payees": {
    reason:
      "reads auth.users (each staff email, to list a person who is also a contact once), which a re-owned role is refused (42501), so it stays owned by postgres, as login_display_name does. Filters by current_shelter_id() by hand; gated by has_permission() (docs/decisions/2026-12-16-staff-paid-schema.md).",
  },
  "function:public.label_translations_for": {
    reason:
      "the language-taking form of label_translations (0608): same dynamic SQL, same auth.users read for the proposer's name, so the same 42501 on a re-owned role. Stays owned by postgres; filters by shelter by hand (0591) and is gated by has_permission().",
  },
  "function:public.label_translations": {
    reason:
      "builds dynamic SQL and reaches auth.users, which a re-owned role is refused (42501, measured by " +
      "scripts/regress-tenancy-reown.mjs 2026-11-14). Stays owned by postgres (docs/decisions/2026-11-14-tenancy-reown.md).",
  },
};

// Role that will own tenant-safe objects once the re-own stream has run. None exists yet.
export const DEFAULT_TENANT_ROLE = null;

export const isInvoker = (opts) => /security_invoker\s*=\s*(true|on)/i.test(opts ?? "");

const key = (kind, schema, name) => `${kind}:${schema}.${name}`;

// views: { schema, name, owner, opts, api } (api = anon or authenticated can select it AND reach its schema)
// functions: { schema, name, owner, secdef, api } (api = anon or authenticated can execute it AND reach its schema)
export function lintCatalogue({ views, functions, tables = [] }, { tenantRole = DEFAULT_TENANT_ROLE, allowed = ALLOWED } = {}) {
  const findings = [];
  const allowedHit = [];
  const seen = new Set();
  for (const v of views) {
    const k = key("view", v.schema, v.name);
    seen.add(k);
    if (!v.api) continue;
    if (isInvoker(v.opts) || (tenantRole && v.owner === tenantRole)) continue;
    (allowed[k] ? allowedHit : findings).push({ rule: 1, object: k, owner: v.owner, why: allowed[k]?.reason });
  }
  for (const f of functions) {
    const k = key("function", f.schema, f.name);
    seen.add(k);
    if (!f.api || !f.secdef) continue;
    if (tenantRole && f.owner === tenantRole) continue;
    (allowed[k] ? allowedHit : findings).push({ rule: 2, object: k, owner: f.owner, why: allowed[k]?.reason });
  }
  // Rule 3: every public table with RLS on must carry the permissive `definer_all` policy (migration 0375). Without it a
  // re-owned view over the table reads 0 rows: the blank-page failure, not a leak. WIDE rule: all RLS tables, not only
  // those a view reads, because the next view over a table is exactly what nobody has written yet.
  for (const t of tables) {
    const k = key("table", t.schema, t.name);
    seen.add(k);
    if (!t.rls || t.hasDefinerAll) continue;
    (allowed[k] ? allowedHit : findings).push({ rule: 3, object: k, owner: t.owner, why: allowed[k]?.reason });
  }
  // An allow-list entry is only meaningful while its object still exists in the catalogue (API-reachable or not).
  const stale = Object.keys(allowed).filter((k) => !seen.has(k));
  return { findings, allowedHit, stale };
}

export const VIEWS_SQL = `
select n.nspname as schema, c.relname as name, pg_get_userbyid(c.relowner) as owner,
       coalesce(c.reloptions::text, '') as opts,
       ((has_table_privilege('anon', c.oid, 'select') and has_schema_privilege('anon', n.oid, 'usage'))
        or (has_table_privilege('authenticated', c.oid, 'select') and has_schema_privilege('authenticated', n.oid, 'usage'))) as api
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where c.relkind in ('v', 'm') and n.nspname in ('public', 'private') order by 1, 2`;

export const FUNCTIONS_SQL = `
select n.nspname as schema, p.proname as name, pg_get_userbyid(p.proowner) as owner, p.prosecdef as secdef,
       ((has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', n.oid, 'usage'))
        or (has_function_privilege('authenticated', p.oid, 'execute') and has_schema_privilege('authenticated', n.oid, 'usage'))) as api
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where p.prokind = 'f' and n.nspname in ('public', 'private') order by 1, 2`;

// RLS tables in public and whether each carries the definer_all policy (named in 0375_reown_definers.sql).
export const TABLES_SQL = `
select n.nspname as schema, c.relname as name, pg_get_userbyid(c.relowner) as owner, c.relrowsecurity as rls,
       exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'definer_all') as "hasDefinerAll"
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where c.relkind in ('r', 'p') and n.nspname = 'public' order by 1, 2`;
