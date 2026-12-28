// The allow-list for scripts/check-production.mjs: named questions about the live database, and the one function
// that can ask them. Read-only is structural, in three layers a reader can verify in under a minute:
//
//   1. There is NO path from argv to SQL. A caller names a check; the SQL below is the only SQL that can run.
//   2. runCheck() is the only code that sends a query, and it wraps every check in `begin read only; ... rollback;`.
//      Postgres itself then refuses any INSERT/UPDATE/DELETE/DDL in that transaction, even one made by a function.
//   3. assertSelectOnly() rejects any check whose SQL is not one SELECT (no `;`, no write keyword), and
//      scripts/check-production.test.mjs runs it over every entry, so a bad check fails `npm test`.
//
// Adding a check = adding an entry here. Results are counts, keys and names of settings, never residents or people.

import { sqlCodeOnly } from "./sql-code-only.mjs";
import { liveUnlisted } from "../check-translations-unlisted.mjs";
import { compareToAllowlist } from "./ungranted-allowlist.mjs";
import { pollRowLine, pollRows, pollVerdict } from "./calendar-poll-rows.mjs";
// The job lists and thresholds live once, in a server-free module the status page also reads (Node strips the types).
import { CRON_STALE_HOURS, DAILY_WORKER_WRITERS, EXPECTED_CRON_JOBS, EXPECTED_WORKER_WRITERS, WORKER_WRITER_RED_AFTER, WORKER_WRITER_STALE_HOURS } from "../../src/lib/status/scheduled-jobs.ts";

const FORBIDDEN = /\b(insert|update|delete|truncate|drop|alter|create|grant|revoke|copy|call|do|vacuum|reindex|set|nextval|setval|pg_terminate_backend|pg_cancel_backend)\b/i;

/** Throws unless `sql` is one SELECT/WITH statement with no write keyword. Reads the SQL through sqlCodeOnly(), so a `--`, `;` or keyword inside a
 * string literal or a comment is not code, and a `--` inside a string cannot truncate the line and hide a write keyword after it. Dollar-quoted bodies are
 * blanked: they are literals to a SELECT, and the one way to run a body (`do`, `create function`) is itself forbidden. */
export function assertSelectOnly(name, sql) {
  const bare = sqlCodeOnly(sql, { dollarBodies: "blank" }).replace(/"[^"]*"/g, '""');
  if (/;/.test(bare)) throw new Error(`check "${name}": more than one statement`);
  if (!/^\s*(select|with)\b/i.test(bare)) throw new Error(`check "${name}": must start with select or with`);
  const hit = FORBIDDEN.exec(bare);
  if (hit) throw new Error(`check "${name}": contains "${hit[0]}"`);
}

/** Tables whose pointer at an organisation is money, stock or a supplier's own detail, not a clinical record (#orgcl). A new table that names an
 * organisation for clinical work carries clinic_flag instead of being added here. */
export const SUPPLIER_SIDE_TABLES = [
  "bills", "bills_inbox", "held_files", "merch_order_parts", "merch_products", "merch_supplier_emails", "shelter_friends",
  "stock_deliveries", "stock_receipts", "supplier_clinic_details", "supplier_kinds", "supplier_locations",
];
export const unlistedSupplierKeys = (rows) => rows.filter((x) => !x.flagged && !SUPPLIER_SIDE_TABLES.includes(x.tbl.replace(/^public\./, "")));

/** Per column of the live view definition (as pg_get_viewdef deparses it): masked by text_approval, served plain, or unrecognised. */
export function textMaskState(def) {
  const state = (guarded, plain) => (guarded.test(def) ? "masked" : plain.test(def) ? "NOT MASKED" : "UNRECOGNISED - read the definition");
  return {
    bio: state(/text_approval = 'public_ok'[^,]*?THEN (?:r\.)?bio\b/, /\br\.bio,/),
    temperament_notes: state(/text_approval = 'public_ok'[^,]*?THEN (?:r\.)?temperament_notes\b/, /\br\.temperament_notes,/),
    translations: state(/text_approval = 'public_ok'[^,]*?THEN private\.approved_translations\(/, /,\s*private\.approved_translations\([^)]*\) AS translations/),
  };
}

export function cronVerdict(r) {
  const stale = (t) => !t || Date.now() - new Date(t).getTime() > 45 * 60 * 1000;
  if (!r.beat_last) return stale(r.alerts_last_cron) ? "no heartbeat yet (not deployed, or the trigger is not firing): not proven either way" : "healthy";
  if (stale(r.beat_last)) return "trigger STOPPED: the heartbeat itself has gone quiet, so the fault is the Cloudflare trigger or the Worker not running";
  if (!stale(r.alerts_last_cron)) return "healthy: trigger firing and the app is writing real runs";
  if (/skipped/.test(r.beat_note ?? "")) return "trigger fires but a stage was SKIPPED (a variable is missing; the note names it)";
  if (/failed|threw|: [45][0-9][0-9]/.test(r.beat_note ?? "")) return "trigger fires and a stage FAILED (see the note)";
  return "trigger fires but no real run was written: the Worker did not reach the app, or the route did not write";
}

// translations-open: every label pair the check has been taught, as [table, column, English column, Thai column] (the Thai column is
// historical since 0600: the Thai text is read from `labels`, so the check holds on a database before and after the drop). Add a row when
// translatable_labels gains a pair; the check's uncovered list names any registered pair missing from here.
const TRANSLATION_ARMS = [
  ["blood_test_types", "name", "name", "name_th"],
  ["supplier_clinic_details", "name", "name", "name_th"],
  ["diet_types", "name", "name", "name_th"],
  ["diets", "name", "name", "name_th"],
  ["enclosures", "name", "name", "name_th"],
  ["features", "name", "name", "name_th"],
  ["fixed_outgoings", "label", "label", "label_th"],
  ["frequency", "label", "label", "label_th"],
  ["immunization_types", "name", "name", "name_th"],
  ["impact_baselines", "label", "label", "label_th"],
  ["item_unit_conversions", "unit", "unit", "unit_th"],
  ["map_rooms", "name", "name", "name_th"],
  ["medication", "name", "name", "name_th"],
  ["memes", "caption_en", "caption_en", "caption_th"],
  ["procedure_types", "name", "name", "name_th"],
  ["project_folders", "name", "name", "name_th"],
  ["residents", "breed", "breed", "breed_th"],
  ["residents", "colour", "colour", "colour_th"],
  ["role_groups", "name", "name", "name_th"],
  ["roles", "name", "name", "name_th"],
  ["site_content", "about_photo_alt", "about_photo_alt", "about_photo_alt_th"],
  ["site_content", "contact_address", "contact_address", "contact_address_th"],
  ["site_content", "donate_photo_alt", "donate_photo_alt", "donate_photo_alt_th"],
  ["site_content", "foster_photo_alt", "foster_photo_alt", "foster_photo_alt_th"],
  ["site_content", "hero_alt", "hero_alt", "hero_alt_th"],
  ["site_content", "registration_text", "registration_text", "registration_text_th"],
  ["site_content", "tagline", "tagline", "tagline_th"],
  ["site_content", "visiting_hours", "visiting_hours", "visiting_hours_th"],
  ["site_content", "volunteer_photo_alt", "volunteer_photo_alt", "volunteer_photo_alt_th"],
  ["site_content_photos", "alt", "alt", "alt_th"],
  ["units", "name", "name", "name_th"],
  ["zones", "name", "name", "name_th"],
];
const TAUGHT_PAIRS = [...new Set(TRANSLATION_ARMS.map(([t, c]) => `('${t}', '${c}')`))].join(", ");
const ARM_SELECTS = TRANSLATION_ARMS.map(([t, c, en], i) => `${i ? "union all " : ""}select '${t}', '${c}', id::text, ${en}, nullif(btrim(labels -> '${en}' ->> 'th'), '') from ${t}`).join(String.fromCharCode(10) + "        ");

/** One line per watched job, with whether the status page would show it red. Pure, so the test can feed it rows. */
export function scheduledWriterLines(r) {
  const now = Date.parse(r.now);
  const ago = (t) => (t ? `${Math.round((now - Date.parse(t)) / 3_600_000)}h ago` : "never");
  const out = [];
  for (const name of EXPECTED_CRON_JOBS) {
    const c = r.cron.find((x) => x.jobname === name);
    if (!c || !c.job_exists) { out.push({ red: true, line: `${name} (pg_cron): RED, job is not installed` }); continue; }
    if (c.active === false) { out.push({ red: true, line: `${name} (pg_cron): RED, switched off` }); continue; }
    if (!c.last_status) { out.push({ red: false, line: `${name} (pg_cron): never run since it was installed` }); continue; }
    const stale = now - Date.parse(c.last_started_at) > CRON_STALE_HOURS * 3_600_000;
    const red = c.last_status === "failed";
    out.push({ red, line: `${name} (pg_cron): ${red ? "RED, " : stale ? "stale, " : ""}last status ${c.last_status}, ran ${ago(c.last_started_at)}; message: ${c.last_message ?? "(none)"}` });
  }
  for (const name of EXPECTED_WORKER_WRITERS) {
    const w = r.writers.find((x) => x.job === name);
    if (!w) { out.push({ red: false, line: `${name} (worker): no row: this job has never reported itself here` }); continue; }
    const red = w.last_outcome === "failed" && w.fail_runs >= WORKER_WRITER_RED_AFTER;
    const limit = DAILY_WORKER_WRITERS.includes(name) ? CRON_STALE_HOURS : WORKER_WRITER_STALE_HOURS;
    const stale = now - Date.parse(w.last_ran_at) > limit * 3_600_000;
    out.push({ red, line: `${name} (worker): ${red ? "RED, " : stale ? "stale, " : ""}last outcome ${w.last_outcome}, ran ${ago(w.last_ran_at)}, ${w.fail_runs} failed in a row; detail: ${w.last_detail ?? "(none)"}` });
  }
  return out;
}

export const CHECKS = {
  "canary-planted-triggers": {
    asks: "For the tables the tenancy canary plants rows into (shelters, residents, attachments): what triggers does each carry and what does each call, and does any of them (or a public function its body names) reach pg_net, net.http, an HTTP or dblink call, pg_notify/NOTIFY or a similar path that leaves the database? A rolled-back transaction undoes everything inside Postgres and nothing outside it, so a hit means planting a row is NOT harmless. Also lists the installed extensions that could send anything out and the event triggers. Informational on the extensions; exits 1 only on a trigger on a planted table that reaches out. (docs/decisions/2026-11-22-tenancy-canary-production-flag.md)",
    // Names and counts only, no row data. The pattern is spliced in once here so the 'hot' list and the trigger test use the same words.
    sql: `with hot as (
        select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosrc ~* '(pg_net|net\\.http|http_(post|get|request)|pg_notify|\\mnotify\\M|dblink|pg_background|supabase_functions|lo_export|to program)'),
      trg as (
        select c.relname as tbl, t.tgname, t.tgenabled::text as enabled, n.nspname || '.' || p.proname as fn,
               (p.prosrc ~* '(pg_net|net\\.http|http_(post|get|request)|pg_notify|\\mnotify\\M|dblink|pg_background|supabase_functions|lo_export|to program)') as direct,
               coalesce((select string_agg(h.proname, ',') from hot h where p.prosrc ~ ('\\m' || h.proname || '\\M') and h.proname <> p.proname), '') as via
          from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace cn on cn.oid = c.relnamespace
          join pg_proc p on p.oid = t.tgfoid join pg_namespace n on n.oid = p.pronamespace
         where not t.tgisinternal and cn.nspname = 'public' and c.relname in ('shelters', 'residents', 'attachments'))
      select json_build_object(
        'triggers', coalesce((select json_agg(json_build_object('table', tbl, 'name', tgname, 'enabled', enabled, 'calls', fn, 'reaches_out', direct or via <> '', 'via', via) order by tbl, tgname) from trg), '[]'::json),
        'extensions', coalesce((select json_agg(extname order by extname) from pg_extension where extname in ('pg_net', 'http', 'dblink', 'postgres_fdw', 'pg_background')), '[]'::json),
        'event_triggers', (select count(*) from pg_event_trigger),
        'outbound_functions', coalesce((select json_agg(proname order by proname) from hot), '[]'::json))`,
    render: (r) => [
      ...(r.triggers.length ? r.triggers.map((t) => `${t.table}: trigger ${t.name} (${t.enabled === "D" ? "disabled" : "enabled"}) calls ${t.calls}${t.reaches_out ? `  <-- REACHES OUT${t.via ? ` via ${t.via}` : ""}` : "; reaches nothing outside the database"}`) : ["no triggers on shelters, residents or attachments"]),
      `outbound-capable extensions installed: ${r.extensions.length ? r.extensions.join(", ") : "none"}; event triggers: ${r.event_triggers}`,
      `public functions whose body names an outbound path: ${r.outbound_functions.length ? r.outbound_functions.join(", ") : "none"} (informational; only a trigger on a planted table matters)`,
    ],
    failed: (r) => r.triggers.some((t) => t.reaches_out),
  },
  "scheduled-writers": {
    asks: "For every scheduled job the System status page watches (the pg_cron jobs and the Worker writers): what was its last outcome, in what words, when did it last run, and how many failed runs in a row? (Exits 1 only on what the page shows red.)",
    // Two sources, one answer: pg_cron jobs through scheduled_job_status (0238), Worker writers from scheduled_writer_runs (0408).
    // The names are the status page's own lists, spliced in as constants: no argv value reaches this string.
    sql: `select json_build_object(
        'cron', (select coalesce(json_agg(row_to_json(c) order by c.jobname), '[]'::json) from scheduled_job_status(array[${EXPECTED_CRON_JOBS.map((n) => `'${n}'`).join(", ")}]) c),
        'writers', (select coalesce(json_agg(row_to_json(w) order by w.job), '[]'::json) from (select job, last_outcome, last_detail, last_ran_at, last_ok_at, fail_runs from scheduled_writer_runs where job in (${EXPECTED_WORKER_WRITERS.map((n) => `'${n}'`).join(", ")})) w),
        'now', now())`,
    render: (r) => scheduledWriterLines(r).map((x) => x.line),
    // Red exactly where health.ts's checkCronJobs is red: pg_cron job missing, off or last run failed; a Worker writer failed
    // WORKER_WRITER_RED_AFTER runs in a row. Never reported, stale and skipped are amber on the page, so they report but do not fail.
    failed: (r) => scheduledWriterLines(r).some((x) => x.red),
  },
  "env-google-holder": {
    asks: "Which shelter holds shelters.uses_environment_google (the one allowed to use this environment's Google Drive and Calendar settings)? Names it by key and name. None is a fault: credentials silently stop resolving.",
    // 0467 / #uegrb. The partial unique index shelters_one_env_google_idx should make two holders impossible; this reads the rows rather than trusting it.
    sql: `select coalesce(json_agg(json_build_object('key', key, 'name', name, 'archived', archived_at is not null) order by key), '[]'::json)
      from shelters where uses_environment_google`,
    render: (rows) => rows.length === 1
      ? [`Exactly one holder: ${rows[0].key} ("${rows[0].name}")${rows[0].archived ? " -- ARCHIVED, so it may not resolve; check it" : ""}.`]
      : rows.length === 0
        ? ["NO shelter holds the flag. Credentials stop resolving with no error and no log. Fix: set it on the right shelter (update shelters set uses_environment_google = true where key = '<key>')."]
        : [`${rows.length} shelters hold the flag, which shelters_one_env_google_idx should make impossible: ${rows.map((r) => `${r.key} ("${r.name}")`).join(", ")}. Do not deploy. The index is missing or invalid on this database (check pg_indexes), then clear the flag on all but the right shelter.`],
    failed: (rows) => rows.length !== 1 || rows[0].archived,
  },
  "water-reading-months": {
    asks: "Which water meter readings are dated in a different month from the month their bill line covers? Lists bill ids, dates and figures only, for a person to judge (#mtred t6). Informational: never fails.",
    sql: `select coalesce(json_agg(json_build_object('bill', l.bill_id, 'date', r.period_end, 'covers', to_char(l.covers_month, 'YYYY-MM'), 'paid', b.bill_date, 'units', r.units_used, 'closing', r.closing_reading) order by r.period_end, l.bill_id), '[]'::json)
      from meter_readings r join bill_lines l on l.id = r.bill_line_id join bills b on b.id = l.bill_id join bill_kinds k on k.id = l.kind_id
      where k.label ilike '%water%' and b.voided_at is null and l.covers_month is not null and date_trunc('month', r.period_end) <> date_trunc('month', l.covers_month)`,
    render: (rows) => rows.length ? rows.map((x) => `bill ${x.bill}: reading dated ${x.date}, covers ${x.covers}, bill dated ${x.paid ?? "-"}, units ${x.units ?? "-"}, closing ${x.closing ?? "-"}`) : ["Every water reading is dated in the month its bill covers."],
    failed: () => false,
  },
  "schema-version": {
    asks: "Which migration was applied last, and how many are applied?",
    sql: `select json_build_object('applied', count(*), 'latest', max(filename)) from schema_migrations`,
    render: (r) => [`${r.applied} migrations applied; the latest is ${r.latest}.`],
  },
  "role-cells": {
    asks: "TRANSIENT CONTEXT, not a finding (who holds what TODAY; roles are a transient grouping of cards, so do not quote this as a measurement): For each role: how many permission cells and cards does it hold? (Cells with no card behind them are stripped the next time that role's cards are saved.)",
    sql: `select coalesce(json_agg(json_build_object('role', r.key,
        'cells', (select count(*) from role_permissions p where p.role_id = r.id),
        'cards', (select count(*) from role_cards c where c.role_id = r.id)) order by r.key), '[]'::json)
      from roles r where r.kind <> 'fixed'`,
    render: (rows) => rows.map((x) => `${x.role}: ${x.cells} cells, ${x.cards} cards`),
  },
  "role-cards": {
    asks: "TRANSIENT CONTEXT, not a finding (who holds what TODAY; roles are a transient grouping of cards, so do not quote this as a measurement): Which cards does each role hold? (Answers 'does any role hold the Operations or Management card?'.)",
    sql: `select coalesce(json_agg(json_build_object('role', r.key,
        'cards', coalesce((select json_agg(c.card order by c.position) from role_cards c where c.role_id = r.id), '[]'::json)) order by r.key), '[]'::json)
      from roles r where r.kind <> 'fixed'`,
    render: (rows) => rows.map((x) => `${x.role}: ${x.cards.length ? x.cards.join(", ") : "(no cards)"}`),
  },
  "doctor-cells": {
    asks: "Does the doctor role hold the 12 cells migration 0230 gave it that still exist, at that level or higher? (0230 gave 13; 0291 retired reference.add_while_recording, which no role can hold.)",
    sql: `select json_build_object('missing', coalesce((select json_agg(w.activity order by w.activity)
        from (values ('resident.record',1),('resident.adoption_news',1),('resident.microchip',2),('visit.book',2),
          ('medical.visits',2),('medical.procedures',2),('medical.blood_tests',2),('medical.prescriptions',2),
          ('medical.immunizations',2),('medical.weight',2),('medical.diet',2),
          ('photos.resident_add',2)) as w(activity, level)
        where not exists (select 1 from role_permissions p join roles r on r.id = p.role_id
          where r.key = 'doctor' and p.activity = w.activity and p.level >= w.level)), '[]'::json),
      'role_exists', exists (select 1 from roles where key = 'doctor'))`,
    render: (r) => !r.role_exists ? ["There is no doctor role."]
      : r.missing.length ? [`MISSING ${r.missing.length} of 12: ${r.missing.join(", ")}`] : ["All 12 doctor cells are present."],
    failed: (r) => !r.role_exists || r.missing.length > 0,
  },
  "role-cards-coverage": {
    asks: "TRANSIENT CONTEXT, not a finding — SUPERSEDED as a fault check by `card-grants-applied`, which asks the card question and guards the same invariant. Kept only to show who is affected today: For each role: which held card needs access the role does not have, and which activity at which level is missing? (After the card-grants release this must print nothing.)",
    // Reads card_grants and card_includes (0257): each held card with everything it includes. Before 0257 is applied to a database
    // this reports a missing table, which is the same finding: that database has no copy of what a card requires.
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from role_cards) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity)
      select coalesce(json_agg(json_build_object('role', r.key, 'card', c.card, 'activity', g.activity,
          'need', g.level, 'have', coalesce(p.level, 0)) order by r.key, c.card, g.activity), '[]'::json)
      from roles r join role_cards c on c.role_id = r.id join g on g.card = c.card
        left join role_permissions p on p.role_id = r.id and p.activity = g.activity
      where r.kind <> 'fixed' and coalesce(p.level, 0) < g.level`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.role}: card ${x.card} needs ${x.activity} at ${x.need === 2 ? "edit/yes" : "read"}, role has ${["none", "read", "edit/yes"][x.have]}`)
      : ["Every held card is covered by its role's access."],
    failed: (rows) => rows.length > 0,
  },
  "cards-union": {
    asks: "TRANSIENT CONTEXT, not a finding — SUPERSEDED as a fault check by `card-cells-backed`, which asks the activity question and guards the same invariant. Kept only to show who is affected today: For each role: are its permission cells exactly the union of its cards' grants? (Lists cells no card backs, and backed access the role lacks.)",
    // Reads card_grants and card_includes, like role-cards-coverage.
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from role_cards) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity),
      want as (select c.role_id, g.activity, max(g.level) as level
        from role_cards c join g on g.card = c.card group by c.role_id, g.activity)
      select coalesce(json_agg(json_build_object('role', r.key,
          'unbacked', coalesce((select json_agg(p.activity order by p.activity) from role_permissions p
            where p.role_id = r.id and not exists (select 1 from want w where w.role_id = r.id and w.activity = p.activity and w.level >= p.level)), '[]'::json),
          'unapplied', coalesce((select json_agg(w.activity order by w.activity) from want w
            where w.role_id = r.id and not exists (select 1 from role_permissions p where p.role_id = r.id and p.activity = w.activity and p.level >= w.level)), '[]'::json))
        order by r.key), '[]'::json)
      from roles r where r.kind <> 'fixed'`,
    render: (rows) => rows.map((x) => x.unbacked.length + x.unapplied.length === 0
      ? `${x.role}: exactly the union of its cards`
      : `${x.role}: ${x.unbacked.length} cells no card backs (${x.unbacked.join(", ") || "-"}); ${x.unapplied.length} backed but missing (${x.unapplied.join(", ") || "-"})`),
    failed: (rows) => rows.some((x) => x.unbacked.length + x.unapplied.length > 0),
  },
  "card-grants-applied": {
    asks: "For each card: does anything that holds it lack an activity the card grants (counting what it includes), and how many holders do? (Names no role: the cells are stored per role, so this counts holders. A card that does nothing is the fault; none is correct.)",
    // Same data as role-cards-coverage, grouped by card. Role archiving was removed in 0272, so no retired-role filter is needed.
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from role_cards) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity)
      select coalesce(json_agg(json_build_object('card', t.card, 'activity', t.activity, 'need', t.level, 'holders', t.holders, 'lacking', t.lacking) order by t.card, t.activity), '[]'::json)
      from (select c.card, g.activity, g.level, count(*) as holders, count(*) filter (where coalesce(p.level, 0) < g.level) as lacking
        from roles r join role_cards c on c.role_id = r.id join g on g.card = c.card
          left join role_permissions p on p.role_id = r.id and p.activity = g.activity
        where r.kind <> 'fixed'
        group by c.card, g.activity, g.level) t
      where t.lacking > 0`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.card}: grants ${x.activity} at ${x.need === 2 ? "edit/yes" : "read"}, but ${x.lacking} of ${x.holders} holders lack it - the card does nothing there`)
      : ["Every held card is fully applied wherever it is held."],
    failed: (rows) => rows.length > 0,
  },
  "card-cells-backed": {
    asks: "For each activity: is any permission cell held that no card the holder has backs, or any card-backed access missing from a holder, and how many holders? (Names no role: the cells are stored per role, so this counts holders. None is correct.)",
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from role_cards) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity),
      want as (select c.role_id, g.activity, max(g.level) as level from role_cards c join g on g.card = c.card group by c.role_id, g.activity),
      live as (select id from roles where kind <> 'fixed'),
      unbacked as (select p.activity, count(*) as n from role_permissions p join live on live.id = p.role_id
        where not exists (select 1 from want w where w.role_id = p.role_id and w.activity = p.activity and w.level >= p.level) group by p.activity),
      unapplied as (select w.activity, count(*) as n from want w join live on live.id = w.role_id
        where not exists (select 1 from role_permissions p where p.role_id = w.role_id and p.activity = w.activity and p.level >= w.level) group by w.activity)
      select json_build_object(
        'unbacked', coalesce((select json_agg(json_build_object('activity', activity, 'holders', n) order by activity) from unbacked), '[]'::json),
        'unapplied', coalesce((select json_agg(json_build_object('activity', activity, 'holders', n) order by activity) from unapplied), '[]'::json))`,
    render: (r) => r.unbacked.length + r.unapplied.length === 0
      ? ["Every permission cell is backed by a card, and every card-backed cell is present."]
      : [...r.unbacked.map((x) => `${x.activity}: held by ${x.holders} with no card backing it`),
         ...r.unapplied.map((x) => `${x.activity}: backed by a card but missing from ${x.holders} holders`)],
    failed: (r) => r.unbacked.length + r.unapplied.length > 0,
  },
  // REWRITTEN 2026-11-09 (docs/decisions/2026-11-09-activities-grantable-ruling.md). It used to list every activity with no
  // card_grants row and fail on any, so it exited 1 for ever: some of those are Admin-only BY A RULING (maintenance.delete,
  // Lutan 2026-10-28), and fault-maintenance-delete below asserts the opposite of what this one flagged. It now asks per
  // LEVEL (it was blind to an activity granted at read but never at edit) and judges the live gaps against the same dated
  // rulings as scripts/check-ungranted-activities.mjs, through the same function: exit 0 when the live Admin-only set is
  // exactly the ruled-or-recorded set, exit 1 naming any activity that joins or leaves it. It keeps the LIVE read on
  // purpose: CI's check reads cards.ts, and only this one sees a card_grants row edited on Who does what.
  "activities-grantable": {
    asks: "For each activity in the catalogue, at each level it has: can any card grant it? An activity+level no card_grants row reaches is Admin-only (Admin passes everything by its own rule and is not a card). Each such gap must be a dated record in docs/ungranted-activities-allowlist.json: ruled Admin-only on purpose, or recorded as found and not yet ruled (printed UNRULED, does not fail). Fails on a gap on neither list, or a record whose gap a card now closes.",
    sql: `select json_build_object(
        'catalogue', (select coalesce(json_agg(a.key order by a.key), '[]'::json) from permission_activities a),
        'gaps', (select coalesce(json_agg(a.key || '@' || case l.n when 1 then 'read' else 'edit' end order by a.key, l.n), '[]'::json)
          from permission_activities a cross join generate_series(1, 2) as l(n)
          where (case a.kind when 'level' then true when 'readonly' then l.n = 1 else l.n = 2 end)
            and coalesce((select max(g.level) from card_grants g where g.activity = a.key), 0) < l.n))`,
    render: (r) => {
      const v = compareToAllowlist(r.gaps, r.catalogue);
      return [
        ...v.ruled,
        ...v.unruled.map((l) => `UNRULED ${l}`),
        ...v.fails.map((l) => `FAIL ${l}`),
        v.fails.length ? `NOT CLEAN: ${v.fails.length} difference(s) from the ruled set above` : `ok   the live Admin-only set matches the allow-list: ${v.summary}`,
      ];
    },
    failed: (r) => compareToAllowlist(r.gaps, r.catalogue).fails.length > 0,
  },
  "fault-residents-lifecycle": {
    asks: "TRANSIENT CONTEXT, not a finding — SUPERSEDED as a fault check by `card-lifecycle-enclosures`, which asks the card question and guards the invariant. Kept only to show who is affected today: Which roles hold the Residents card or a placement cell but not facility.enclosures at read? (They cannot move, hospitalise, foster/adopt or record a death: the enclosure lookup is refused.)",
    sql: `select coalesce(json_agg(json_build_object('role', r.key,
        'residents_card', exists (select 1 from role_cards c where c.role_id = r.id and c.card = 'residents'),
        'placement_cells', coalesce((select json_agg(p.activity order by p.activity) from role_permissions p where p.role_id = r.id and p.activity like 'placement.%'), '[]'::json),
        'enclosures_read', exists (select 1 from role_permissions p where p.role_id = r.id and p.activity = 'facility.enclosures' and p.level >= 1)) order by r.key), '[]'::json)
      from roles r where r.kind <> 'fixed'
        and (exists (select 1 from role_cards c where c.role_id = r.id and c.card = 'residents')
          or exists (select 1 from role_permissions p where p.role_id = r.id and p.activity like 'placement.%'))`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.role}: Residents card ${x.residents_card ? "held" : "not held"}, ${x.placement_cells.length} placement cells, enclosures read ${x.enclosures_read ? "yes" : "NO - BLOCKED"}`)
      : ["No role holds the Residents card or a placement cell."],
    failed: (rows) => rows.some((x) => !x.enclosures_read),
  },
  "fault-clinic-visit-save": {
    asks: "TRANSIENT CONTEXT, not a finding — SUPERSEDED as a fault check by `card-clinic-visit-save`, which asks the card question and guards the invariant. Kept only to show who is affected today: Which roles hold a card or cell that books or saves a clinic visit (Book clinic visits, Medical records, visit.book) but not clinics.list? (The clinic list is empty and the field is required.)",
    sql: `select coalesce(json_agg(json_build_object('role', r.key,
        'cards', coalesce((select json_agg(c.card order by c.card) from role_cards c where c.role_id = r.id and c.card in ('book_clinic_visits', 'medical_records')), '[]'::json),
        'visit_book', exists (select 1 from role_permissions p where p.role_id = r.id and p.activity = 'visit.book'),
        'clinics_list', exists (select 1 from role_permissions p where p.role_id = r.id and p.activity = 'clinics.list' and p.level >= 1)) order by r.key), '[]'::json)
      from roles r where r.kind <> 'fixed'
        and (exists (select 1 from role_cards c where c.role_id = r.id and c.card in ('book_clinic_visits', 'medical_records'))
          or exists (select 1 from role_permissions p where p.role_id = r.id and p.activity = 'visit.book'))`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.role}: cards ${x.cards.join(", ") || "(none)"}, visit.book ${x.visit_book ? "yes" : "no"}, clinics.list ${x.clinics_list ? "yes" : "NO - BLOCKED"}`)
      : ["No role holds a clinic-visit card or cell."],
    failed: (rows) => rows.some((x) => !x.clinics_list),
  },
  // The next two restate fault-residents-lifecycle and fault-clinic-visit-save as card questions (Lutan, 2026-10-28: analysis is by card).
  // Same subject, but `failed` now fires on a CARD that does something with a required piece missing, which stays true after the role
  // assignments are rebuilt. Written by reading, not run: production credentials are not in a worktree.
  "card-lifecycle-enclosures": {
    asks: "Does any card grant a placement.* activity (move, hospitalise, foster/adopt, record a death) without also granting facility.enclosures at read, counting what it includes? (The enclosure lookup would be refused. None is correct.)",
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from card_grants) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity)
      select coalesce(json_agg(json_build_object('card', p.card, 'placements', p.acts) order by p.card), '[]'::json)
      from (select g.card, json_agg(g.activity order by g.activity) as acts from g where g.activity like 'placement.%' group by g.card) p
      where not exists (select 1 from g where g.card = p.card and g.activity = 'facility.enclosures' and g.level >= 1)`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.card}: grants ${x.placements.length} placement activities but not facility.enclosures at read - BLOCKED`)
      : ["Every card that grants a placement activity also grants facility.enclosures at read."],
    failed: (rows) => rows.length > 0,
  },
  "card-clinic-visit-save": {
    asks: "Does any card grant visit.book without also granting clinics.list at read, counting what it includes? (The clinic list would be empty and the field is required. None is correct.)",
    sql: `with g(card, activity, level) as (select c0.card, cg.activity, max(cg.level) from (select distinct card from card_grants) c0 cross join lateral card_closure(array[c0.card]) cl join card_grants cg on cg.card = cl.card group by c0.card, cg.activity)
      select coalesce(json_agg(json_build_object('card', b.card) order by b.card), '[]'::json)
      from g b where b.activity = 'visit.book'
        and not exists (select 1 from g where g.card = b.card and g.activity = 'clinics.list' and g.level >= 1)`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.card}: grants visit.book but not clinics.list at read - BLOCKED`)
      : ["Every card that grants visit.book also grants clinics.list at read."],
    failed: (rows) => rows.length > 0,
  },
  "calendar-pending": {
    asks: "Which vet visits does the System status calendar tile count as 'waiting to be sent', and what do they have in common? (Ids and dates only, no names.)",
    // Same test as isPending() in src/lib/clinics/calendar-sync.ts: never synced, or marked out of date after the last sync.
    // gap_seconds is out_of_date minus synced: a small positive number on every row points at the two clocks, not at Google.
    sql: `select coalesce(json_agg(json_build_object('id', v.id, 'date', v.appointment_date, 'past', v.appointment_date < now(),
        'status', v.status, 'archived', v.archived_at is not null, 'has_event', v.calendar_event_id is not null,
        'synced_at', v.calendar_synced_at, 'out_of_date_at', v.calendar_out_of_date_at, 'error', v.calendar_error,
        'gap_seconds', round(extract(epoch from (v.calendar_out_of_date_at - v.calendar_synced_at))::numeric, 1),
        'db_now', now()) order by v.appointment_date, v.id), '[]'::json)
      from clinic_visits v
      where v.calendar_out_of_date_at is not null
        and (v.calendar_synced_at is null or v.calendar_out_of_date_at > v.calendar_synced_at)`,
    render: (rows) => {
      if (!rows.length) return ["No vet visit is waiting: the tile should say every visit is in the calendar."];
      const out = [`${rows.length} vet visit(s) counted as waiting:`];
      for (const x of rows) {
        out.push(`${x.id}  ${String(x.date).slice(0, 16)} ${x.past ? "(past)" : "(upcoming)"}  ${x.status}${x.archived ? ", archived" : ""}  event ${x.has_event ? "yes" : "no"}`
          + `  synced ${x.synced_at ?? "never"}  out of date ${x.out_of_date_at}  gap ${x.gap_seconds === null ? "n/a" : x.gap_seconds + "s"}`
          + `  error: ${x.error ?? "(none)"}`);
      }
      const withError = rows.filter((x) => x.error).length;
      const past = rows.filter((x) => x.past).length;
      out.push(`In common: ${withError} of ${rows.length} carry an error (so they are failing, not waiting); ${past} are past, ${rows.length - past} upcoming; `
        + `${rows.filter((x) => x.synced_at === null).length} were never synced; ${rows.filter((x) => x.gap_seconds !== null && x.gap_seconds < 5).length} have out-of-date less than 5s after their sync (a clock or in-flight re-stamp).`);
      return out;
    },
    failed: (rows) => rows.length > 0,
  },
  "calendar-recent": {
    asks: "Which visits lost their calendar event in the last 14 days, and did the poll cancel them? (Ids, dates and status only.)",
    sql: `select coalesce(json_agg(json_build_object('id', v.id, 'status', v.status, 'appointment_date', v.appointment_date,
        'calendar_changed_at', v.calendar_changed_at, 'calendar_change_kind', v.calendar_change_kind,
        'calendar_synced_at', v.calendar_synced_at, 'archived', v.archived_at is not null) order by v.calendar_synced_at desc), '[]'::json)
      from clinic_visits v
      where v.calendar_event_id is null and v.calendar_synced_at > now() - interval '14 days'
        and (v.status <> 'scheduled' or v.calendar_change_kind is not null or v.appointment_date < now())`,
    render: (rows) => rows.length
      ? rows.map((x) => `visit ${x.id}: ${x.status}${x.archived ? " (archived)" : ""}, dated ${x.appointment_date}, event gone at sync ${x.calendar_synced_at}, calendar change ${x.calendar_change_kind ?? "none"} at ${x.calendar_changed_at ?? "n/a"}`)
      : ["No visit lost its event in the last 14 days."],
  },
  "visit-duplicates": {
    asks: "Which resident and clinic have a cancelled and a scheduled visit within one day of each other? (Ids, dates and status only; backlog item 2, the overdue-and-cancelled duplicates.)",
    sql: `select coalesce(json_agg(json_build_object('cancelled_id', c.id, 'scheduled_id', s.id,
        'cancelled_date', c.appointment_date, 'scheduled_date', s.appointment_date,
        'cancelled_created_by', c.created_by, 'scheduled_created_by', s.created_by,
        'cancelled_created_at', c.created_at, 'scheduled_created_at', s.created_at,
        'cancelled_kind', c.calendar_change_kind, 'scheduled_kind', s.calendar_change_kind) order by c.appointment_date desc), '[]'::json)
      from clinic_visits c
      join clinic_visits s on s.resident_id = c.resident_id and s.clinic_id = c.clinic_id and s.id <> c.id
        and s.status = 'scheduled' and abs(extract(epoch from (s.appointment_date - c.appointment_date))) < 86400
      where c.status = 'cancelled'`,
    render: (rows) => rows.length
      ? rows.map((x) => `cancelled ${x.cancelled_id} (${x.cancelled_date}, made ${x.cancelled_created_at} by ${x.cancelled_created_by ?? "?"}, kind ${x.cancelled_kind ?? "none"}) vs scheduled ${x.scheduled_id} (${x.scheduled_date}, made ${x.scheduled_created_at} by ${x.scheduled_created_by ?? "?"}, kind ${x.scheduled_kind ?? "none"})`)
      : ["No cancelled/scheduled pair for one resident and clinic on the same day."],
  },
  "calendar-cron": {
    asks: "Is the 15-minute calendar cron reaching the app, and which migrations were applied in the last 3 days? (Dates and file names only.)",
    // calendar_sync_state is written by every poll the sweep makes: a last_run_at that stopped moving means the sweep is not running.
    sql: `select json_build_object('now', now(),
        'alerts_last_cron', (select max(ran_at) from status_alert_runs where trigger = 'cron' and coalesce(note, '') not like 'heartbeat:%'),
        'beat_last', (select max(ran_at) from status_alert_runs where trigger = 'cron' and note like 'heartbeat:%'),
        'beat_note', (select note from status_alert_runs where trigger = 'cron' and note like 'heartbeat:%' order by ran_at desc limit 1),
        'state', coalesce((select json_agg(json_build_object('shelter', sh.key, 'shelter_archived', sh.archived_at is not null,
          'calendar', left(md5(st.calendar_id), 8), 'created_at', st.created_at,
          'connection', case when cr.shelter_id is null then 'none' when cr.calendar_id = st.calendar_id then 'this' else 'other' end,
          'token_status', case when cr.calendar_id = st.calendar_id then cr.token_status end,
          'dead_alerted_at', case when cr.calendar_id = st.calendar_id then cr.dead_alerted_at end,
          'last_run_at', st.last_run_at, 'last_ok_at', st.last_ok_at, 'last_error', st.last_error, 'has_token', st.sync_token is not null)
          order by sh.key, st.created_at)
        from calendar_sync_state st left join shelters sh on sh.id = st.shelter_id
        left join shelter_calendar_credentials cr on cr.shelter_id = st.shelter_id), '[]'::json),
        'migrations', coalesce((select json_agg(json_build_object('file', filename, 'at', applied_at) order by applied_at) from schema_migrations where applied_at > now() - interval '3 days'), '[]'::json))`,
    render: (r) => [
      `Database time now: ${r.now}`,
      // Separate lines on purpose: the Worker's heartbeat (worker/heartbeat.mjs) proves only that the trigger fired; a real run is a row the
      // app's route wrote. A heartbeat must never be read as a real run, or a dead cron looks fixed.
      `status alerts: last REAL cron run ${r.alerts_last_cron ?? "never"} (written by the app's route; same trigger as the calendar sweep)`,
      `worker heartbeat: last trigger fired ${r.beat_last ?? "never"}${r.beat_note ? ` - ${r.beat_note}` : ""}`,
      `verdict: ${cronVerdict(r)}`,
      // #9mln7: each row named (shelter key, a hash of its calendar id, when the row was made) and judged on its own, so a dead
      // connection can no longer hide behind a live one. `token held` below is the poll's sync cursor, NOT the Google sign-in.
      ...(r.state.length ? pollRows(r.state).map((x) => pollRowLine(x)) : ["poll: no calendar_sync_state row (the poll has never run)."]),
      `poll verdict: ${pollVerdict(r.state)}`,
      ...r.migrations.map((m) => `migration ${m.file} applied ${m.at}`),
    ],
  },
  // REWRITTEN 2026-10-28. It used to ask which roles hold Do Maintenance and FAIL if any did, on the
  // premise "no delete control exists". Both halves were wrong: the delete control does exist
  // (MaintenanceJobView, gated can(perms, "maintenance.delete")) and NO card grants that activity, so
  // only Admin passes - which is exactly what Lutan decided on 2026-10-28, asked directly: "Only admin
  // can delete maintenance, keep it that way." The old check therefore reported the intended design as
  // a fault on every run, and would have done so for ever. 0265's own header had already said it:
  // "maintenance.delete, which Do maintenance has never held; the job page only promised it."
  // So the useful question is the inverse, and it GUARDS his decision instead of restating a dead fault.
  "fault-maintenance-delete": {
    asks: "Does any card grant maintenance.delete, which would take deleting a maintenance job outside Admin? (Lutan, 2026-10-28: only Admin deletes. None is correct.)",
    sql: `select coalesce(json_agg(json_build_object('card', g.card) order by g.card), '[]'::json)
      from card_grants g where g.activity = 'maintenance.delete'`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.card}: GRANTS maintenance.delete - deleting a job is no longer Admin-only`)
      : ["No card grants maintenance.delete, so only Admin can delete a maintenance job - as decided."],
    failed: (rows) => rows.length > 0,
  },
  // The suppliers-backfill check was retired with 0348, which dropped the columns it read (docs/decisions/2026-11-09-suppliers-cleanup.md).
  // REWRITTEN 2026-11-10 (#v6r4m). It used to ask 0343's rule (published and status <> 'draft'), which 0347 retired: a closed
  // appeal ("Treatment") kept the animal public under 0343 and no longer does. It now resolves "running" through the SAME
  // function the views use, private.appeal_running(), and adds the second half public_appeals applies, text_approval = 'public_ok'.
  // 0347 is live on production, so this is no longer a pre-release warning. It is a reading: which running, text-approved appeals
  // are public through the override alone (their animal is not ticked Ready for adoption). That is the design, so it never fails.
  "appeal-override": {
    asks: "Which running, text-approved appeals (private.appeal_running() and text_approval = 'public_ok', exactly as public_appeals asks) belong to an animal that is NOT ticked Ready for adoption? Each is public through the appeal alone. A reading of the design, not a fault. Lists title and status only. Read-only.",
    sql: `select json_build_object(
        'applied_0347', (select count(*) > 0 from schema_migrations where filename like '0347%'),
        'running_appeals', (select count(*) from appeals a where private.appeal_running(a.published, a.status) and a.text_approval = 'public_ok'),
        'by_override', (select coalesce(json_agg(json_build_object('title', a.title, 'status', a.status) order by a.created_at), '[]'::json)
           from appeals a join residents r on r.id = a.resident_id
          where private.appeal_running(a.published, a.status) and a.text_approval = 'public_ok' and not r.ready_for_adoption))`,
    render: (r) => {
      const n = r.by_override.length;
      const head = `${r.running_appeals} running, text-approved appeal(s); ${n} of them for an animal not ticked Ready for adoption. 0347 is ${r.applied_0347 ? "APPLIED here, so the running rule is live" : "NOT applied here, so the site may still use 0343's rule"}.`;
      if (n === 0) return [head, "No animal is public through an appeal alone."];
      return [head, ...r.by_override.map((a) => `  public through the appeal alone: "${a.title}" (${a.status})`)];
    },
    failed: () => false,
  },
  // Added 2026-11-10 (#v6r4m). The reading nobody could take for 0347: residents in an enclosure who are neither adoption-ready nor
  // under a running, text-approved appeal, so public_enclosures no longer lists them. The denominator mirrors public_enclosures
  // exactly (an enclosure outside the Lifecycle zone), because that is the surface 0347 gated; public_resident_cards is unchanged.
  "not-listed-publicly": {
    asks: "Which residents sit in an enclosure but are neither ticked Ready for adoption nor under a running, text-approved appeal, so public_enclosures no longer lists them? A reading, not a fault. Names only. Read-only.",
    sql: `select coalesce(json_agg(json_build_object('name', r.name) order by r.name), '[]'::json)
      from residents r
      join private.resident_current_state s on s.resident_id = r.id
      join enclosures e on e.id = s.current_enclosure_id
      join zones z on z.id = e.zone_id
     where z.name <> 'Lifecycle'
       and not r.ready_for_adoption
       and not exists (select 1 from appeals a where a.resident_id = r.id
                        and private.appeal_running(a.published, a.status) and a.text_approval = 'public_ok')`,
    render: (rows) => {
      const cap = 40;
      const head = `${rows.length} resident(s) in an enclosure are not listed publicly (neither adoption-ready nor under a running appeal).`;
      if (!rows.length) return [head];
      return [head, ...rows.slice(0, cap).map((x) => `  ${x.name}`), ...(rows.length > cap ? [`  ...and ${rows.length - cap} more`] : [])];
    },
    failed: () => false,
  },
  "clinic-login-helpers": {
    asks: "Of the four clinic-login helper functions (current_clinic_resident_ids, clinic_login_owns_visit, doctor_can_write_attachment, clinic_login_may_edit_doctor): does each still exist, and does any live policy, view, other function or column rule call it? (Object names only.)",
    // Reads pg_proc, pg_policies, pg_views, pg_constraint and pg_attrdef, with -- comments stripped so a note that mentions a name does not
    // count as a call. A trigger runs a function, so a trigger is found through the function it names. Whole-word match.
    sql: `select coalesce(json_agg(json_build_object('function', f.fn,
        'exists', exists (select 1 from pg_proc p where p.proname = f.fn and p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)),
        'called_by', (
          select coalesce(json_agg(x.who order by x.who), '[]'::json) from (
            select 'function ' || n.nspname || '.' || p.proname as who
              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public', 'private') and p.prokind = 'f' and p.proname <> f.fn
               and regexp_replace(pg_get_functiondef(p.oid), '--[^\n]*', '', 'g') ~ ('\\m' || f.fn || '\\M')
            union all
            select 'policy ' || pl.schemaname || '.' || pl.tablename || ' :: ' || pl.policyname
              from pg_policies pl
             where regexp_replace(coalesce(pl.qual, '') || ' ' || coalesce(pl.with_check, ''), '--[^\n]*', '', 'g') ~ ('\\m' || f.fn || '\\M')
            union all
            select 'view ' || c.relnamespace::regnamespace || '.' || c.relname
              from pg_class c
             where c.relkind in ('v', 'm') and c.relnamespace::regnamespace::text in ('public', 'private')
               and pg_get_viewdef(c.oid) ~ ('\\m' || f.fn || '\\M')
            union all
            select 'constraint ' || c.conrelid::regclass || ' :: ' || c.conname
              from pg_constraint c
             where c.contype = 'c' and pg_get_constraintdef(c.oid) ~ ('\\m' || f.fn || '\\M')
            union all
            select 'column default ' || d.adrelid::regclass || '.' || d.adnum
              from pg_attrdef d
             where pg_get_expr(d.adbin, d.adrelid) ~ ('\\m' || f.fn || '\\M')
          ) x)) order by f.fn), '[]'::json)
      from (values ('current_clinic_resident_ids'), ('clinic_login_owns_visit'), ('doctor_can_write_attachment'), ('clinic_login_may_edit_doctor')) as f(fn)`,
    render: (rows) => rows.flatMap((x) => !x.exists ? [`${x.function}: does not exist`]
      : x.called_by.length ? [`${x.function}: CALLED by ${x.called_by.length}`, ...x.called_by.map((w) => `    ${w}`)]
      : [`${x.function}: exists, called by nothing`]),
  },
  // #rv4qk. What 0348 (suppliers cleanup) moves, as ROWS so it survives the Management API (a RAISE NOTICE never comes back).
  // Reads the schema first, so it answers on both sides of 0348: it names no column 0348 drops.
  "supplier-vendor-rows": {
    asks: "How many Vendor contacts are live vs archived, how many suppliers are live vs archived, and is 0348 applied (do stock_vendors, stock_receipts.supplier_contact_id, stock_deliveries.supplier_contact_id and suppliers.source_contact_id still exist)? Counts only. Read-only.",
    sql: `select json_build_object(
        'vendor_contacts_live', (select count(*) from contacts where type = 'Vendor' and archived_at is null),
        'vendor_contacts_archived', (select count(*) from contacts where type = 'Vendor' and archived_at is not null),
        'vendor_contacts_archived_by_0348', (select count(*) from contacts where type = 'Vendor' and archive_reason = 'Moved to Suppliers (0348)'),
        'suppliers_live', (select count(*) from suppliers where archived_at is null),
        'suppliers_archived', (select count(*) from suppliers where archived_at is not null),
        'stock_vendors_view', exists (select 1 from pg_views where schemaname = 'public' and viewname = 'stock_vendors'),
        'receipts_contact_col', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_receipts' and column_name = 'supplier_contact_id'),
        'deliveries_contact_col', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_deliveries' and column_name = 'supplier_contact_id'),
        'suppliers_source_col', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'suppliers' and column_name = 'source_contact_id'))`,
    render: (r) => [
      `0348 ${r.stock_vendors_view || r.receipts_contact_col || r.deliveries_contact_col || r.suppliers_source_col ? "NOT applied (old view/columns still present)" : "applied (view and columns gone)"}`,
      `Vendor contacts: ${r.vendor_contacts_live} live, ${r.vendor_contacts_archived} archived (${r.vendor_contacts_archived_by_0348} of them archived by 0348)`,
      `Suppliers: ${r.suppliers_live} live, ${r.suppliers_archived} archived`,
    ],
  },
  "supplier-names": {
    asks:
      "Which suppliers does the database hold, when was each created, how many branches has it, and do any two live names normalise to the same thing? Names and dates only: no address, phone or spend. Wanted because a bulk load can create a second row for a supplier that was already there under another spelling (#bbase).",
    sql: `select json_build_object(
        'rows', (select coalesce(json_agg(json_build_object(
              'name', s.name,
              'created', to_char(s.created_at, 'YYYY-MM-DD HH24:MI'),
              'archived', s.archived_at is not null,
              'branches', (select count(*) from supplier_locations l where l.supplier_id = s.id))
            order by s.created_at, lower(s.name)), '[]'::json) from suppliers s),
        'duplicates', (select coalesce(json_agg(d.g), '[]'::json) from (
              select json_build_object('norm', norm, 'names', json_agg(name order by name)) as g
              from (select name, regexp_replace(lower(name), '[^[:alnum:]]', '', 'g') as norm
                      from suppliers where archived_at is null) n
              group by norm having count(*) > 1 order by norm) d))`,
    render: (r) => [
      `${r.rows.length} supplier row(s); ${r.rows.filter((s) => s.archived).length} archived`,
      ...r.rows.map(
        (s) =>
          `  ${s.created}  ${s.archived ? "ARCHIVED " : ""}${s.name}${s.branches ? ` (${s.branches} branch${s.branches > 1 ? "es" : ""})` : ""}`,
      ),
      r.duplicates.length
        ? `${r.duplicates.length} name(s) shared by two live rows once spacing and punctuation are ignored:`
        : "No two live names normalise to the same thing.",
      ...r.duplicates.map((d) => `  SAME: ${d.names.join(" | ")}`),
    ],
  },
  "clinic-visit-doctors": {
    asks: "For each clinic, how many of its visits name a doctor row (which itself belongs to a clinic) and how many name only free text? Counts only, no names. Wanted because the on-site visits are done by volunteers FROM clinics, so they should hang off the volunteer's own clinic, and we need to know whether that can be recovered from the data or needs a person (#orgcl).",
    sql: `select coalesce(json_agg(json_build_object(
          'name', c.name,
          'visits', (select count(*) from clinic_visits v where v.clinic_id = c.id),
          'withDoctorRow', (select count(*) from clinic_visits v where v.clinic_id = c.id and v.doctor_id is not null),
          'freeTextOnly', (select count(*) from clinic_visits v where v.clinic_id = c.id and v.doctor_id is null and coalesce(btrim(v.doctor_name), '') <> ''),
          'noDoctorAtAll', (select count(*) from clinic_visits v where v.clinic_id = c.id and v.doctor_id is null and coalesce(btrim(v.doctor_name), '') = ''),
          'doctorsOnFile', (select count(*) from doctor_clinics dc where dc.clinic_id = c.id))
        order by c.name), '[]'::json) from clinics c`,
    render: (rows) => rows.map((c) =>
      `${c.name}: ${c.visits} visit(s) — ${c.withDoctorRow} name a doctor on file, ${c.freeTextOnly} name a doctor only as text, ${c.noDoctorAtAll} name none; ${c.doctorsOnFile} doctor(s) on file`),
  },
  "table-policy-commands": {
    asks: "For each public table with row security on, which commands (select/insert/update/delete) have no policy that can answer true for anyone? A policy counts as live when it resolves through has_permission(), is_admin() or a row test; one that only calls a function known to be false, or has no policy at all, does not. (Table and command names only.)",
    // RLS denies by default, so a command with no live policy is refused for everyone, Admin included (Admin's bypass runs inside
    // has_permission()/is_admin(), which only a policy invokes). 'all' policies cover every command. Comments are stripped before matching.
    // 'dead' = the policy text names is_clinic_login() or clinic_login_may_edit_doctor(), which cannot return true since 0259.
    sql: `select coalesce(json_agg(json_build_object('table', t.relname, 'command', c.cmd,
        'live', (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname
                  and (p.cmd = upper(c.cmd) or p.cmd = 'ALL')
                  and regexp_replace(coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''), '--[^\n]*', '', 'g') !~ '\\m(is_clinic_login|clinic_login_may_edit_doctor)\\M'),
        'dead', (select coalesce(json_agg(p.policyname), '[]'::json) from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname
                  and (p.cmd = upper(c.cmd) or p.cmd = 'ALL')
                  and regexp_replace(coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''), '--[^\n]*', '', 'g') ~ '\\m(is_clinic_login|clinic_login_may_edit_doctor)\\M'))
        order by t.relname, c.cmd), '[]'::json)
      from pg_class t cross join (values ('select'), ('insert'), ('update'), ('delete')) as c(cmd)
     where t.relnamespace = 'public'::regnamespace and t.relkind = 'r' and t.relrowsecurity
       and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname
                  and (p.cmd = upper(c.cmd) or p.cmd = 'ALL')
                  and regexp_replace(coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''), '--[^\n]*', '', 'g') !~ '\\m(is_clinic_login|clinic_login_may_edit_doctor)\\M')`,
    render: (rows) => rows.length
      ? rows.map((x) => `${x.table}: nobody can ${x.command}${x.dead.length ? ` (only dead policies: ${x.dead.join(", ")})` : " (no policy)"}`)
      : ["Every table with row security has a live policy for all four commands."],
  },
  "translations-open": {
    asks: "Management → Translations, as it reports itself: how many rows are MISSING (a label with no Thai on a list that is not optional, or a prose row nobody has approved) and how many are OUT OF DATE (the English changed after the translation was written), by group? Counts and group names only — no bio, no story, no name.",
    // The page builds this from label_translations() and the translation queue (src/app/management/translations/TranslationQueue.tsx):
    // missing = labels with status 'missing' + prose rows whose status is 'pending' or 'draft' (a machine draft is not written by a
    // person); stale = labels with status 'stale' + prose rows whose status is 'stale'. "Shown as typed" is a deliberate answer and
    // is counted apart, never as missing.
    //
    // label_translations() itself cannot be called here: it is security definer and returns nothing to a session holding no
    // translations permission, which is every session this harness opens. So the registered label pairs are read directly, one
    // UNION arm each, and `uncovered` names any pair in translatable_labels this list has not been taught — so a label registered
    // by a later migration shows up as a gap in the CHECK rather than as a silently missing count.
    // If the database is behind on migrations the query stops with "could not run" naming the table it could not find; that is the
    // same finding said another way (`node scripts/apply-migrations.mjs --status --env production`).
    //
    // 0293 added label_drafts: a label with no live Thai but a proposal waiting reads 'proposed' on the screen, and since
    // 2026-11-01 it reads 'proposed' here too, counted apart from missing exactly as label_translations() counts it.
    //
    // WHY IT WAITED, AND WHAT RELEASED IT. The app half asked for this on 2026-10-31 and deliberately answered "not yet"
    // (docs/decisions/2026-10-31-label-drafts-the-app-half.md): this check's SQL is embedded in a do $o$ ... $o$ block
    // (buildQuery, below) and must be ONE statement starting with select or with, so every relation it names is resolved when
    // that block is planned. A query mentioning label_drafts therefore STOPS on a database without the table -- it cannot
    // degrade, be guarded by to_regclass, or test for the table first -- and a check that stops tells the release manager
    // nothing at all, which is strictly worse than one that under-reports by a known amount. Production had no such table, so
    // naming it would have broken the check there to report a figure that was zero anyway.
    // 0293 and 0294 are now applied to production (296 of 296, 2026-11-01, confirmed with
    // "node scripts/apply-migrations.mjs --status --env production"), so the table exists everywhere this check runs and the
    // join is safe. THE CAVEAT DOES NOT EXPIRE: a check may name only relations every database it is pointed at already has,
    // so a relation a migration has not yet reached production must still stay out of here until it has.
    // What the waiting cost, measured on dev 2026-10-31: the check said 383 missing where the screen said 311 missing and 72
    // waiting -- the proposals were silently counted as nobody having done the work.
    // The arms and the `taught` list are generated from TRANSLATION_ARMS (top of this file), one row each, so they cannot drift apart.
    // `uncovered` reads `taught`, never `arm`: an arm is a select from a table, and an EMPTY table contributes no rows, so testing
    // coverage against the arms made a correctly taught pair read as untaught the moment its table was empty (fixed_outgoings on
    // production, 2026-10-31). Coverage is a property of the list, not of the data. Every table named is still resolved at plan
    // time, so a table that does not exist stops the check, as before.
    sql: `with taught(table_name, column_name) as (values ${TAUGHT_PAIRS}),
      arm(table_name, column_name, row_id, en, th) as (
        ${ARM_SELECTS}),
      label_state as (
        select l.label_group as grp,
               case when a.th is null then case when d.row_id is not null then 'proposed'
                                               when l.optional then 'as_typed' else 'missing' end
                    when s.source_text is distinct from a.en then 'stale' else 'current' end as state
          from arm a
          join translatable_labels l on l.table_name = a.table_name and l.column_name = a.column_name
          left join label_sources s on s.table_name = a.table_name and s.row_id = a.row_id and s.column_name = a.column_name
          left join label_drafts d on d.table_name = a.table_name and d.row_id = a.row_id and d.column_name = a.column_name
         where nullif(btrim(a.en), '') is not null),
      prose_state as (
        select t.table_name as grp, case when t.status in ('pending', 'draft') then 'missing'
                                         when t.status = 'stale' then 'stale' else 'current' end as state
          from translation_queue t)
      select json_build_object(
        'labels', json_build_object(
          'missing', (select count(*) from label_state where state = 'missing'),
          'stale', (select count(*) from label_state where state = 'stale'),
          'proposed', (select count(*) from label_state where state = 'proposed'),
          'as_typed', (select count(*) from label_state where state = 'as_typed'),
          'by_group', (select coalesce(json_agg(json_build_object('group', g.grp, 'missing', g.m, 'stale', g.s, 'proposed', g.p) order by g.grp), '[]'::json)
             from (select grp, count(*) filter (where state = 'missing') as m, count(*) filter (where state = 'stale') as s,
                          count(*) filter (where state = 'proposed') as p
                     from label_state group by grp having count(*) filter (where state in ('missing', 'stale', 'proposed')) > 0) g)),
        'prose', json_build_object(
          'missing', (select count(*) from prose_state where state = 'missing'),
          'stale', (select count(*) from prose_state where state = 'stale'),
          'by_table', (select coalesce(json_agg(json_build_object('table', p.grp, 'missing', p.m, 'stale', p.s) order by p.grp), '[]'::json)
             from (select grp, count(*) filter (where state = 'missing') as m, count(*) filter (where state = 'stale') as s
                     from prose_state group by grp having count(*) filter (where state in ('missing', 'stale')) > 0) p)),
        'uncovered', (select coalesce(json_agg(l.table_name || '.' || l.column_name order by l.table_name, l.column_name), '[]'::json)
           from translatable_labels l
          where not exists (select 1 from taught a where a.table_name = l.table_name and a.column_name = l.column_name)))`,
    render: (r) => {
      const missing = r.labels.missing + r.prose.missing;
      const stale = r.labels.stale + r.prose.stale;
      return [
        `${missing} missing, ${stale} out of date (${r.labels.missing}/${r.labels.stale} labels, ${r.prose.missing}/${r.prose.stale} prose); ` +
          `${r.labels.proposed} labels have Thai proposed and waiting for someone to approve it; ${r.labels.as_typed} labels are shown as typed on purpose.`,
        ...r.labels.by_group.map((g) => `   label ${g.group}: ${g.missing} missing, ${g.stale} out of date, ${g.proposed} waiting to be approved`),
        ...r.prose.by_table.map((p) => `   prose ${p.table}: ${p.missing} missing, ${p.stale} out of date`),
        r.uncovered.length
          ? `NOT COUNTED — ${r.uncovered.length} registered label(s) this check has not been taught: ${r.uncovered.join(", ")}. Add an arm for each.`
          : "Every registered label pair is counted.",
      ];
    },
    // Flags only the blind spot. A backlog of untranslated wording is the shelter's to work through, not a fault.
    failed: (r) => r.uncovered.length > 0,
  },
  "translations-unlisted": {
    asks: "Which Thai columns does the database hold that Management → Translations never lists? (A `_th` column on a base table with no row in translatable_labels.) Column names only.",
    // Every table added since 0166 that carries its Thai in a paired column had to be registered by hand, and several were not, so
    // their wording is invisible to the one screen that exists for translating. Names the columns; deciding which are deliberate
    // (a seeded vocabulary whose Thai ships with it) is a person's job.
    sql: `select coalesce(json_agg(c.table_name || '.' || c.column_name order by c.table_name, c.column_name), '[]'::json)
      from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
     where c.table_schema = 'public' and c.column_name like '%\\_th'
       and not exists (select 1 from translatable_labels l where l.table_name = c.table_name and l.th_column = c.column_name)`,
    // The exception list is the file check's own DELIBERATE, imported, so the two cannot drift. A gap not named there fails.
    render: (rows) => {
      const { unlisted, deliberate } = liveUnlisted(rows);
      return [
        ...(unlisted.length
          ? [`${unlisted.length} Thai column(s) no one can reach from Translations:`, ...unlisted.map((x) => `   ${x}`)]
          : ["Every Thai column on a base table is registered on Translations or named as deliberate."]),
        ...(deliberate.length ? [`Named as deliberate in check-translations-unlisted.mjs, so not counted: ${deliberate.join(", ")}.`] : []),
      ];
    },
    failed: (rows) => liveUnlisted(rows).unlisted.length > 0,
  },
  "assistant-could-not-help": {
    asks: "What has the assistant failed to answer? Counts of the 'unmatched' (no parser placed the sentence) and 'refused' rows it keeps for 90 days, and the newest 25 with id, date, status and what was typed. Names no login and no resident; the typed text is exactly as typed. Informational: it flags nothing.",
    // Reads assistant_actions (0070), the rows Settings -> Assistant log lists. The retention rule (0227) keeps these two statuses 90 days.
    sql: `select json_build_object(
        'unmatched', count(*) filter (where status = 'unmatched'),
        'refused', count(*) filter (where status = 'refused'),
        'oldest', min(created_at),
        'newest', max(created_at),
        'recent', coalesce((select json_agg(x order by x.created_at desc) from (select id, created_at, status, left(request_text, 200) as typed
            from assistant_actions where status in ('unmatched', 'refused') order by created_at desc limit 25) x), '[]'::json))
      from assistant_actions where status in ('unmatched', 'refused')`,
    render: (r) => (r.unmatched + r.refused === 0
      ? ["No could-not-help rows are held (nothing was missed in the last 90 days, or the rows have not been written yet)."]
      : [`${r.unmatched} not understood, ${r.refused} refused; oldest ${String(r.oldest).slice(0, 10)}, newest ${String(r.newest).slice(0, 10)}.`,
         ...r.recent.map((x) => `${String(x.created_at).slice(0, 16).replace("T", " ")} ${x.status} ${x.id} ${JSON.stringify(x.typed)}`)]),
  },
  "public-hash-not-a-tag": {
    asks: "How many residents have a # in temperament_notes or past_story_notes that is NOT a link to a resident, and so loses its # on the public pages (stripTagMarkup)? Counts per column, plus the distinct fragments that START WITH A DIGIT (such as #1). A fragment that starts with a letter could be a typed name, so only its count is shown. Names no resident and prints no note text. Informational: it flags nothing.",
    // docs/decisions/2026-11-03-tags-two-faults.md. A # counts as a tag when a live resident_note_tags row on that resident and column points at a
    // resident whose #name is in the text; anything else at the start of a word is what stripTagMarkup strips by mistake.
    sql: `with src as (
        select 'temperament_notes' as col, id, temperament_notes as txt from residents where temperament_notes is not null
        union all
        select 'past_story_notes', id, past_story_notes from residents where past_story_notes is not null),
      hits as (
        select s.col, s.id, s.txt, m[1] as frag from src s, regexp_matches(s.txt, '(?:^|\s)(#\S+)', 'g') m),
      loose as (
        select h.* from hits h
         where not exists (select 1 from resident_note_tags n join residents r on r.id = n.to_resident_id
                            where n.from_resident_id = h.id and n.source_table = 'residents' and n.source_column = h.col
                              and n.archived_at is null and position('#' || r.name in h.txt) > 0))
      select json_build_object(
        'with_hash', (select count(distinct (col, id)) from hits),
        'loose_temperament', (select count(distinct id) from loose where col = 'temperament_notes'),
        'loose_past_story', (select count(distinct id) from loose where col = 'past_story_notes'),
        'loose_letter_start', (select count(*) from loose where frag ~ '^#[^0-9]'),
        'digit_fragments', coalesce((select json_agg(x order by x.n desc, x.frag) from
            (select left(frag, 12) as frag, count(*) as n from loose where frag ~ '^#[0-9]' group by 1) x), '[]'::json))`,
    render: (r) => [
      `${r.with_hash} (resident, column) pair(s) hold a # at the start of a word.`,
      `Not a tag, so stripped on the public pages by mistake: ${r.loose_temperament} resident(s) in temperament_notes, ${r.loose_past_story} in past_story_notes (${r.loose_letter_start} letter-start fragment(s) in all).`,
      ...(r.digit_fragments.length ? ["Digit-start fragments:", ...r.digit_fragments.map((x) => `   ${x.frag} x${x.n}`)] : ["No digit-start fragments."]),
    ],
  },
  "intake-date-extra-same-day-rows": {
    asks: "For how many residents would correct_intake_date() move a weight or diet row the intake did not create? record_intake() (0248) writes at most ONE weight and ONE diet row dated the intake date; the correction (0307) moves EVERY weight and diet row still dated the old intake date. So: residents with more than one weight row, or more than one diet row, dated their intake date, counting archived weights too (the move does not skip them), plus how many of those rows were created more than a day after the resident. Prints resident codes and counts only; no name, note or weight value. Informational: it flags nothing.",
    // docs/decisions/2026-11-04-intake-date-same-day-check.md. "Created by the intake" = at most one row per table; any further row on that date is one the move would take along.
    sql: `with w as (
        select r.id, r.resident_code, count(*) as n, count(*) filter (where x.created_at > r.created_at + interval '1 day') as late
          from residents r join weight x on x.resident_id = r.id and x.date = r.intake_date group by r.id, r.resident_code),
      d as (
        select r.id, r.resident_code, count(*) as n, count(*) filter (where x.created_at > r.created_at + interval '1 day') as late
          from residents r join resident_diets x on x.resident_id = r.id and x.start_date = r.intake_date group by r.id, r.resident_code)
      select json_build_object(
        'residents', (select count(*) from residents where intake_date is not null),
        'weight_extra', (select count(*) from w where n > 1),
        'weight_extra_rows_late', (select coalesce(sum(late), 0) from w where n > 1),
        'diet_extra', (select count(*) from d where n > 1),
        'diet_extra_rows_late', (select coalesce(sum(late), 0) from d where n > 1),
        'weight_codes', coalesce((select json_agg(resident_code order by resident_code) from w where n > 1), '[]'::json),
        'diet_codes', coalesce((select json_agg(resident_code order by resident_code) from d where n > 1), '[]'::json))`,
    render: (r) => [
      `${r.residents} resident(s) have an intake date.`,
      `Weight: ${r.weight_extra} resident(s) with more than one row dated the intake date (${r.weight_extra_rows_late} row(s) created over a day after the resident).`,
      `Diet: ${r.diet_extra} resident(s) with more than one row starting on the intake date (${r.diet_extra_rows_late} row(s) created over a day after the resident).`,
      ...(r.weight_codes.length ? [`Weight codes: ${r.weight_codes.join(", ")}`] : []),
      ...(r.diet_codes.length ? [`Diet codes: ${r.diet_codes.join(", ")}`] : []),
    ],
  },
  "deceased-archive-outstanding": {
    asks: "Which residents read deceased but have no finished archive? For each deceased resident: the code, the date of death, whether deceased_archived_at is set, whether the Drive summary and index files are recorded, and whether the placement history is exactly Intake then Deceased (the placement TYPES in order, e.g. Intake,Deceased,DeceasedInError after a withdrawn death). Lists only the ones OUTSTANDING (no archive time, or a file missing). Codes, dates, true/false and placement types only: no resident name, no bio, no story. Informational: it flags nothing.",
    // Settles #314hq part (2) and #36egc (docs/decisions/2026-11-06-scripts-tooling-three.md). Generalised from the R-0323 question to ANY resident whose
    // archive is outstanding. Columns: residents.deceased_archived_at, deceased_summary_drive_file_id, deceased_index_drive_file_id (0026); is_deceased and
    // date_of_death are on the view resident_current_state (0001), keyed by resident_id. Retrying is the hub's "Retry archive" button; this check never writes.
    sql: `with d as (
        select r.id, r.resident_code, s.date_of_death, r.deceased_archived_at,
               (r.deceased_summary_drive_file_id is not null) as has_summary,
               (r.deceased_index_drive_file_id is not null) as has_index,
               (select string_agg(p.placement_type::text, ',' order by p.start_date, p.created_at)
                  from placement_history p where p.resident_id = r.id) as placements
          from residents r join resident_current_state s on s.resident_id = r.id
         where s.is_deceased),
      o as (select * from d where deceased_archived_at is null or not has_summary or not has_index)
      select json_build_object(
        'deceased', (select count(*) from d),
        'outstanding', (select count(*) from o),
        'no_archive_time', (select count(*) from o where deceased_archived_at is null),
        'history_is_intake_then_deceased', (select count(*) from d where placements = 'Intake,Deceased'),
        'rows', coalesce((select json_agg(json_build_object(
            'code', resident_code, 'died', to_char(date_of_death at time zone 'UTC', 'YYYY-MM-DD'),
            'archived_at', to_char(deceased_archived_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
            'summary', has_summary, 'index', has_index, 'placements', placements) order by resident_code) from o), '[]'::json))`,
    render: (r) => [
      `${r.deceased} resident(s) read deceased; ${r.history_is_intake_then_deceased} of them have a placement history of exactly Intake then Deceased.`,
      r.outstanding === 0
        ? "None outstanding: every deceased resident has an archive time and both Drive files recorded."
        : `${r.outstanding} OUTSTANDING (${r.no_archive_time} with no archive time):`,
      ...r.rows.map((x) => `   ${x.code} died ${x.died ?? "unknown"}; archived ${x.archived_at ?? "NOT SET"}; summary ${x.summary ? "yes" : "NO"}; index ${x.index ? "yes" : "NO"}; placements ${x.placements}`),
    ],
  },
  "supplier-fk-flag": {
    asks: "Does every foreign key to suppliers either carry clinic_flag (a clinical record, so the organisation cannot be un-ticked while it exists) or belong to a table listed as supplier-side? (#orgcl, 0563)",
    sql: `select json_build_object('rows', coalesce(json_agg(x order by x.tbl, x.con), '[]'::json)) from (
        select c.conrelid::regclass::text as tbl, c.conname as con,
               exists (select 1 from pg_attribute a where a.attrelid = c.conrelid and a.attnum = any (c.conkey) and a.attname = 'clinic_flag') as flagged
          from pg_constraint c
         where c.contype = 'f' and c.confrelid = 'public.suppliers'::regclass) x`,
    render: (r) => {
      const bad = unlistedSupplierKeys(r.rows);
      return bad.length
        ? [`${bad.length} foreign key(s) to suppliers neither carry clinic_flag nor are on the supplier-side list:`, ...bad.map((x) => `   ${x.tbl} (${x.con})`)]
        : [`All ${r.rows.length} foreign keys to suppliers carry clinic_flag or are supplier-side.`];
    },
    failed: (r) => unlistedSupplierKeys(r.rows).length > 0,
  },
  "bill-tables-counts": {
    asks: "How many rows does the database hold in premises, bill_kinds, bill_accounts, suppliers and supplier_locations? Counts only, REPORT-ONLY: it asserts no figure (nobody has measured production yet, and a guessed number would go red on its first run) and says nothing about access. Wanted before the bill upload pushes rows at production (#bbase task 7).",
    sql: `select json_build_object(
        'premises', (select count(*) from premises),
        'bill_kinds', (select count(*) from bill_kinds),
        'bill_accounts', (select count(*) from bill_accounts),
        'suppliers', (select count(*) from suppliers),
        'supplier_locations', (select count(*) from supplier_locations))`,
    render: (r) => [
      `premises ${r.premises}; bill_kinds ${r.bill_kinds}; bill_accounts ${r.bill_accounts}; suppliers ${r.suppliers}; supplier_locations ${r.supplier_locations}.`,
      "Report only: no figure is asserted.",
    ],
  },
  "label-translations-by-shelter": {
    asks: "Does label_translations(), the function Management → Translations reads its label rows from, still return a label whose row belongs to a shelter other than the one asking? It is asked as a signed-in login holding a translations card of the host shelter (lannacareforanimals.org, or the shelter keyed lanna). The function is owned by postgres, so no per-shelter policy runs inside it (#lblsh t1). NOT whether foreign labels exist: another shelter's own rows are normal and do not fail. Table names and COUNTS only — no label text, row id or person. Exits 1 if the function returns a foreign row, or there is no host shelter or card-holding login to ask as.",
    asHostRequest: "select coalesce((select h.shelter_id from shelter_hosts h where h.host in ('lannacareforanimals.org', 'www.lannacareforanimals.org') limit 1), (select s.id from shelters s where s.key = 'lanna'))",
    asHostAdmin: true,
    sql: `select json_build_object(
          'host_shelter', (select s.key from shelters s where s.id = public.current_shelter_id()),
          'trusted', public.is_trusted_caller(),
          'returned', (select count(*) from public.label_translations()),
          'tables_without_shelter_column', (select count(distinct t.table_name) from translatable_labels t where not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'shelter_id')),
          'foreign_by_table', coalesce((select json_agg(json_build_object('table', z.table_name, 'foreign', z.n) order by z.n desc, z.table_name) from (
              select t.table_name,
                     (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.label_translations() l where l.table_name = %L and not exists (select 1 from public.%I x where x.id::text = l.row_id and (x.shelter_id is null or x.shelter_id = public.current_shelter_id()))', t.table_name, t.table_name), false, true, '')))[1]::text::int as n
                from (select distinct t2.table_name from translatable_labels t2
                       where exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t2.table_name and c.column_name = 'shelter_id')) t) z
             where z.n > 0), '[]'::json))`,
    render: (r) => [
      !r.host_shelter || r.trusted
        ? "NOT ANSWERED: the function could not be asked as a signed-in login of a shelter (no host shelter, or the request reads as trusted)."
        : `Asked as a signed-in login holding a translations card of shelter "${r.host_shelter}".`,
      (r.returned === 0 ? "NOT ANSWERED: it returned nothing, so no card-holding login was found to ask as. " : "") + `The function returned ${r.returned} label row(s); ${r.tables_without_shelter_column} registered table(s) have no shelter column and cannot be judged.`,
      ...r.foreign_by_table.map((x) => `   LEAK ${x.table}: ${x.foreign} row(s) belonging to another shelter`),
      r.foreign_by_table.length === 0 ? "None of the rows returned belongs to another shelter." : "LEAK: the function returns other shelters' labels.",
    ],
    failed: (r) => !r.host_shelter || r.trusted || r.returned === 0 || r.foreign_by_table.length > 0,
  },
  "label-writers-can-run": {
    asks: "Can the functions that save a Thai label (set_label_th, approve_label_th) run at all? They are owned by rls_definer and call private.labels_with(); if rls_definer has no execute on it, Save & approve for labels is refused for every caller, own shelter included (#lblsh t1). Function names and true/false only.",
    sql: `select json_build_object('owner_of_set', (select pg_get_userbyid(p.proowner) from pg_proc p where p.proname = 'set_label_th' limit 1), 'owner_of_approve', (select pg_get_userbyid(p.proowner) from pg_proc p where p.proname = 'approve_label_th' limit 1), 'labels_with_exists', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'labels_with'), 'owner_can_execute', (select bool_and(has_function_privilege(pg_get_userbyid(sp.proowner), lw.oid, 'execute')) from pg_proc sp, pg_proc lw join pg_namespace n on n.oid = lw.pronamespace where sp.proname = 'set_label_th' and n.nspname = 'private' and lw.proname = 'labels_with'))`,
    render: (r) => [`set_label_th owner: ${r.owner_of_set}; approve_label_th owner: ${r.owner_of_approve}; private.labels_with exists: ${r.labels_with_exists}.`, r.owner_can_execute ? "The owner can execute labels_with: label saves can run." : "FAULT: the owner of set_label_th cannot execute private.labels_with, so label saves are refused."],
    failed: (r) => !r.owner_can_execute,
  },
  "translations-by-shelter": {
    asks: "Does private.translation_queue, the view Management → Translations lists from, still return a row belonging to a shelter other than the one asking? The view is asked as a signed-in request of the host's shelter (lannacareforanimals.org, or the shelter keyed lanna where that host is not mapped). Before 0522 it ran as the owner of translations, skipped the per-shelter policy, and every foreign row it listed failed to save (#trsav). Also prints which shelter owns each translations row: another shelter's own open rows are normal and do not fail. Shelter keys, table names and COUNTS only — no source text, translation, row id or person. Exits 1 if the view returns a foreign row, or there is no shelter to ask as.",
    // The view filters on the request's claims and header. A Management API query carries neither, which is_trusted_caller()
    // reads as trusted and lets every row through, so both are set (transaction-local) before the SELECT.
    asHostRequest: "select coalesce((select h.shelter_id from shelter_hosts h where h.host in ('lannacareforanimals.org', 'www.lannacareforanimals.org') limit 1), (select s.id from shelters s where s.key = 'lanna'))",
    sql: `with host as (select public.current_shelter_id() as shelter_id)
        select json_build_object(
          'host_shelter', (select s.key from shelters s where s.id = (select shelter_id from host)),
          'trusted', public.is_trusted_caller(),
          'view_rows', (select count(*) from private.translation_queue),
          'view_foreign', (select count(*) from private.translation_queue q join translations t on t.id = q.id
                            where t.shelter_id is distinct from (select shelter_id from host)
                              and not (t.shelter_id is null and t.table_name = 'platform_content')),
          'total', (select count(*) from translations),
          'platform', (select count(*) from translations where shelter_id is null and table_name = 'platform_content'),
          'no_shelter_not_platform', (select count(*) from translations where shelter_id is null and table_name <> 'platform_content'),
          'others_open', (select count(*) from translations t
                           where t.shelter_id is not null and t.shelter_id is distinct from (select shelter_id from host)
                             and t.status in ('pending', 'stale', 'draft')),
          'by_shelter', coalesce((select json_agg(x order by x.rows desc, x.shelter) from (
              select coalesce(s.key, '(no shelter)') as shelter,
                     t.table_name,
                     count(*) as rows,
                     count(*) filter (where t.status in ('pending', 'stale', 'draft')) as open_rows,
                     bool_or(t.shelter_id is not distinct from (select shelter_id from host)) as is_host_shelter
                from translations t
                left join shelters s on s.id = t.shelter_id
               group by 1, 2) x), '[]'::json))`,
    render: (r) => [
      !r.host_shelter || r.trusted
        ? "NOT ANSWERED: the view could not be asked as a shelter's signed-in request (no host shelter, or the request reads as trusted)."
        : `Asked as a signed-in request of shelter "${r.host_shelter}".`,
      `${r.total} translations row(s) in all: ${r.platform} platform (no shelter, correct), ${r.no_shelter_not_platform} with no shelter and not platform (should be 0).`,
      ...r.by_shelter.map((x) => `   ${x.shelter}${x.is_host_shelter ? " (this host)" : ""} · ${x.table_name}: ${x.rows} row(s), ${x.open_rows} still open`),
      `${r.others_open} open row(s) belong to another shelter (their own, not a fault).`,
      r.view_foreign === 0
        ? `The view returned ${r.view_rows} row(s), none of them another shelter's.`
        : `LEAK: the view returned ${r.view_rows} row(s), ${r.view_foreign} of them another shelter's. Each would fail to save.`,
    ],
    failed: (r) => !r.host_shelter || r.trusted || r.view_foreign > 0,
  },
  // Added for #tapvw t1. 0343 masked the free text in public_resident_cards unless text_approval = 'public_ok'; 0391 restated
  // 0342's definition (no mask) and 0512 carried it forward. This reads the LIVE definition rather than trusting the files.
  "tapvw-text-mask": {
    asks: "Does the live public_resident_cards view still hide bio, temperament_notes and their translations when a resident's text is private_only, and how many residents are private_only? Counts only, no names. Read-only.",
    sql: `select json_build_object(
        'definition', pg_get_viewdef('public.public_resident_cards'::regclass, true),
        'residents', (select count(*) from residents),
        'private_only', (select count(*) from residents where text_approval = 'private_only'),
        'leaking', (select count(*) from public.public_resident_cards c join residents r2 on r2.id = c.id
            where coalesce(r2.text_approval, '') <> 'public_ok' and (c.bio is not null or c.temperament_notes is not null or c.translations is not null)),
        'private_with_text', (select count(*) from residents where text_approval = 'private_only'
            and (nullif(btrim(bio), '') is not null or nullif(btrim(temperament_notes), '') is not null)))`,
    render: (r) => {
      const m = textMaskState(r.definition);
      return [
        ...Object.entries(m).map(([col, state]) => `${col}: ${state}`),
        `${r.leaking} row(s) the view returns carry text its resident has not approved (asked of the rows, not the definition).`,
        `${r.private_only} of ${r.residents} resident(s) are private_only; ${r.private_with_text} of them have a bio or temperament note.`,
      ];
    },
    failed: (r) => r.leaking > 0 || Object.values(textMaskState(r.definition)).some((v) => v !== "masked"),
  },
  // Added for #rmxrl t2. roles.key is unique per shelter (0387), so one key may be held by several shelters.
  "role-keys-shared": {
    asks: "How many distinct role keys exist, and how many are held by more than one shelter (retired roles included)? Role keys and counts only. Admin is decided by roles.is_admin, not by its key, so a shared Admin key is marked is_admin. A measurement, not a fault. Read-only.",
    sql: `with k as (
          select key, count(distinct shelter_id) as shelters, bool_or(is_admin) as is_admin from roles group by key)
        select json_build_object(
          'shelters', (select count(*) from shelters),
          'distinct_keys', (select count(*) from k),
          'shared', coalesce((select json_agg(json_build_object('key', key, 'shelters', shelters, 'is_admin', is_admin) order by key)
                                from k where shelters > 1), '[]'::json))`,
    render: (r) => [
      `${r.distinct_keys} distinct role key(s) across ${r.shelters} shelter(s); ${r.shared.length} held by more than one shelter.`,
      ...r.shared.map((x) => `   ${x.key}: ${x.shelters} shelters${x.is_admin ? " (is_admin)" : ""}`),
    ],
    failed: () => false,
  },
};

/** Wrap one check in a read-only transaction. The result rides out in an exception message, as the harnesses do. */
export function buildQuery(name) {
  const check = Object.hasOwn(CHECKS, name) ? CHECKS[name] : undefined;
  if (!check) throw new Error(`no such check: ${name}`);
  assertSelectOnly(name, check.sql);
  // asHostRequest: a SELECT returning a shelter id; the check's SQL then runs as that shelter's signed-in request (#trsav t11).
  if (check.asHostRequest) assertSelectOnly(name, check.asHostRequest);
  // asHostAdmin: the claims also carry a login of that shelter holding a translations card, for a function that gates on one (#lblsh t3).
  const claims = check.asHostAdmin
    ? `json_build_object('role', 'authenticated', 'sub', (select ur.user_id from user_roles ur join role_permissions rp on rp.role_id = ur.role_id where rp.activity in ('translations.manage', 'translations.view') and ur.shelter_id = (${check.asHostRequest}) limit 1))::text`
    : `'{"role":"authenticated"}'`;
  const request = check.asHostRequest
    ? `perform set_config('request.headers', json_build_object('x-shelter-id', (${check.asHostRequest}))::text, true); perform set_config('request.jwt.claims', ${claims}, true); `
    : "";
  return `begin read only;\ndo $o$ begin ${request}raise exception 'CHECK-RESULT %', ((${check.sql})::jsonb); end $o$;\nrollback;`;
}

/** Run one named check; returns the parsed result. The only place a query leaves this machine. */
export async function runCheck(name, { ref, token }) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: buildQuery(name) }),
  });
  const text = await r.text();
  let msg = text;
  try { msg = JSON.parse(text).message ?? text; } catch {}
  const m = /CHECK-RESULT (.*)/.exec(msg);
  if (!m) throw new Error(`${name}: no result (HTTP ${r.status}): ${String(msg).slice(0, 300)}`);
  return JSON.parse(m[1]);
}
