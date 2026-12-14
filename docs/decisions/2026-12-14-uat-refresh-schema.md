# 2026-12-14 — Refreshing UAT from production: the schema half (#uatrf t2)

**Migration:** `supabase/migrations/0538_uat_refresh_runs.sql`. **Harness:** `supabase/harness/0538_uat_refresh_runs.sql`.
**This file is the specification for #uatrf t7** (the console button, the progress screen and the cron copy step) and for
t9 (the PC script). Brief t7 from this; nothing below needs re-deriving.

## The design, settled by Lutan on 2026-12-14

- A button in the **production** platform console starts a refresh. **Production holds a UAT write key; UAT never holds
  production's.** A compromise of production can harm only UAT, which holds a scrubbed copy.
- One Worker request cannot copy a database, so **the press only inserts a run row.** The existing 15-minute production
  cron copies the next few tables per tick into UAT, in dependency order, clearing UAT's copy of each table first, until
  done. An hour or more is accepted.
- **What it carries is option (c):** production's `public` (and `private`, which has no tables today) data; **no `auth`**
  (UAT keeps its own logins); **emails and phone numbers scrubbed before the write**; **the run refuses if the scrub did
  not touch a table it expected to.** `shelter_hosts` is remapped to `uat.lannacare.org` as the last step (t3), or UAT
  answers for no shelter and every list reads empty.
- A PC script (t9) runs the same refresh in one go when speed matters, through **the same copy module**: two copies of the
  copy logic would drift, and the one that drifted is the one that mails a real person.

## What 0538 holds

| Object | What it is | Who may use it |
| --- | --- | --- |
| `uat_refresh_runs` | one row per run: `source` (console/script), `started_by`, `created_at`, `state` (queued, running, done, failed, cancelled), `started_at`, `finished_at`, `error` | no login; only the functions below |
| `uat_refresh_tables` | one row per table per run: `table_name` (`schema.table`), `position`, `state` (pending, running, done, failed), `scrub_expected`, `rows_copied`, `rows_scrubbed`, `error`, `started_at`, `finished_at` | no login; only the functions below |
| `uat_refresh_runs_one_live_idx` | **one queued-or-running run at a time**, a partial unique index on `(true)`. A second press fails with 23505 whatever the button showed | the database |
| `product_admin_start_uat_refresh()` | the press: inserts a queued run, returns its id; 23505 worded *"a UAT refresh is already queued or running"* | product administrator **and aal2** |
| `product_admin_cancel_uat_refresh(id)` | ends a queued or running run as cancelled; returns false if it was not live | product administrator **and aal2** |
| `product_admin_uat_refresh_runs(n)` | newest runs, with per-run tallies (tables total/done, rows copied/scrubbed) | product administrator (reads at aal1, as 0411 left reads) |
| `product_admin_uat_refresh_tables(id)` | one run's tables in copy order | product administrator |
| `record_uat_refresh_run(run, state, error)` | the cron and script move a run's state; with `run` null, the PC script starts its own run (`source 'script'`, 23505 if one is live). **A run that has already ended is left alone**, so a cancel is never overwritten by a tick in flight | **service role only**, security invoker |
| `record_uat_refresh_table(run, table, position, state, scrub_expected, copied, scrubbed, error)` | upserts one table's progress; counts are totals for that table, not increments | **service role only**, security invoker |

Shape copied from `0503_platform_costs.sql` (product-admin gate plus aal2, 42501 otherwise) and from `0408`'s
`record_scheduled_writer_run` for the service-role recorders. Not shelter-scoped: a refresh is the product's. RLS on,
everything revoked from `anon` and `authenticated`; `definer_all` for `rls_definer` and the four `product_admin_*`
functions owned by `rls_definer` (0375's convention, so `check-tenancy-migrations.mjs` needs no exemption). The six objects
are declared in `docs/hard-coded-security-registry.json` under the PADMIN list, as 0503's are: **outside the card system by
Lutan's decision of 2026-11-18, not debt.**

**The cancel function goes one step past the task's "and nothing else", on purpose:** with one-live-run enforced by the
database, a run left `running` by a cron that died would hold the button shut for good, with no way out but SQL. A cancel is
the smallest thing that keeps the rule safe.

**Proven on dev (rollback harness, every call made as `authenticated` with `request.jwt.claims` set):** a non-product-admin
gets 42501 from start, cancel and both reads, and 42501 reading either table directly; a product admin at aal1 cannot start
(42501) but can read; at aal2 a run starts and a second is refused with 23505 from the console **and** from the script path;
the recorders are refused to `authenticated`; after a run ends a new one starts; a cancel survives a late cron tick; `anon`
holds nothing.

## The three questions the brief left to this stream

### (a) The cron writes progress through the two service-role-only functions, not directly

The Worker could write the tables directly (`service_role` holds the grants), but it calls `record_uat_refresh_run` and
`record_uat_refresh_table` instead. **Why:** the rules a run obeys (one live run, timestamps stamped once, an ended run not
reopened, a cancel not overwritten) live in one place, and the cron and the PC script share them rather than each
re-implementing them. **It is consistent with the registry:** `serviceRoleSites` records each service-role call site by file
and says what it may touch — `worker/writer-runs.mjs` is recorded as *"one function call ... executable by service_role
only. Grants no access to anyone."* **t7 must add one `serviceRoleSites` entry for its Worker file in that form** (it reads
production through the service role and writes UAT with the UAT key; it records progress only through these two
functions). The functions are security **invoker**, so they are not `security definer` functions for the hard-coded
security check and need no `database.declared` entry.

### (b) The table list, its order and its scrub columns are a CONSTANT IN CODE beside the copy module

Chosen, as the brief recommended. **Why:** the list changes exactly when the schema changes, so it belongs in the same PR as
the migration that adds a table, reviewed with it; the PC script imports the same constant, so the two cannot disagree; and
a seeded table would need a data migration for every new table and could differ between environments. **The history is not
lost:** `uat_refresh_tables` records the name, position and scrub flag each run actually used.

**What t7 owes so a constant cannot silently fall behind the schema:** a check (a unit test against the migrations, or a
read of `information_schema` at the start of every run) that **every `public` base table is either in the copy list or in an
explicit not-copied list**, and that **every column named in a scrub rule exists**. A run that finds an unlisted table
refuses, the same way a missed scrub does. Without this, the first table added after t7 ships is simply not copied, or worse,
copied unscrubbed.

### (c) Which tables the scrub touches, by name

Read from dev's real schema on 2026-12-14 (`information_schema.columns`, every `public` column whose name holds email,
phone, LINE, WhatsApp, address, contact or a note). `private` holds no tables today. **Emails become
`scrubbed+<table>-<row id>@example.invalid`** (unique, so a unique index still holds, and `.invalid` can never route);
**phone, WhatsApp and LINE ids become null where the column allows it, otherwise a fixed `+66 000 000 000`.**

**Scrubbed: contact routes (emails, phones and phone-equivalent messaging ids)**

| Table | Columns |
| --- | --- |
| `contacts` | `email`, `phone`, `whatsapp`, `line_id` |
| `suppliers` | `email`, `phone`, `whatsapp`, `line_id` |
| `supplier_locations` | `phone` |
| `supporters` | `email`, `phone` |
| `donations` | `donor_email`, `donor_phone` |
| `desexing_drive_signups` | `owner_email`, `owner_phone` |
| `animal_reports` | `reporter_email`, `reporter_phone` |
| `merch_orders` | `buyer_email`, `buyer_phone` |
| `shelter_enquiries` | `email`, `phone` |
| `adoption_update_submissions` | `sender_email` |
| `shelters` | `account_holder_email`, `account_holder_phone`, `account_holder_whatsapp` (the shelter account holder's own details, shown on the platform console) |
| `site_content` | `contact_email`, `contact_phone`, `contact_line`, `whatsapp_number` (the shelter's own public details, not a person's — scrubbed because UAT's public site and enquiry notices route to them, and UAT must not mail the shelter's real inbox either) |
| `clinics` | `contact_info` (free text that holds clinic phone numbers; replaced whole) |

**Scrubbed: free text of the person tables, by pattern** — email-shaped strings and runs of nine or more digits (spaces,
dashes and a leading `+` allowed) replaced with `[scrubbed]`: `contacts.notes`, `suppliers.notes`,
`supplier_locations.notes`, `supporters.note`, `donations.note`, `desexing_drive_signups.notes`,
`animal_reports.description`, `shelter_enquiries.message`, `adoption_update_submissions.note`, `merch_supplier_emails.body`.

**Scrubbed beyond (c)'s letter, a stream judgement recorded here:** `donation_tax_ids.tax_id`, a national tax number kept
under its own retention rule (0385). Not an email or phone, but nothing a test needs reads it, and it is the most sensitive
identifier in the schema. Replaced with a fixed placeholder.

**Not copied at all** (they belong to production as a platform, hold secrets, or are UAT's own; t7's not-copied list starts
here): `product_admins`, `product_admin_login_grants`, `product_admin_lookups` (production's administrators by login and
email), `shelter_drive_credentials`, `shelter_calendar_credentials`, `calendar_sync_state` (production's Google secrets and
sync tokens; UAT has its own), `front_door_handoffs`, `shelter_export_requests` (token hashes), `scheduled_writer_runs`,
`status_alert_runs`, `status_alert_test_requests` (production's own health), `uat_refresh_runs`, `uat_refresh_tables`
(this record), `schema_migrations` (UAT's ledger of its own migrations), and **`audit_log`** — every audited row's before
and after are stored as JSON there, emails and phones included, so copying it would carry everything the scrub removed.

**Deliberately NOT scrubbed, and why:**

- **Postal addresses** (`contacts.address`, `suppliers.address`, `supplier_locations.address`, `merch_orders.ship_address`,
  `desexing_drives.venue_address`). (c) as chosen covers emails and phones, the routes by which UAT could reach a person;
  nothing in the app posts a letter. They are still real people's addresses on a second environment (below).
- **Names** (`contacts`, `donations.donor_name`, `merch_orders.buyer_name`, `animal_reports.reporter_name`,
  `desexing_drive_signups.owner_name`, `shelter_enquiries.contact_name`, `app_users.display_name`). Resident matching, bill
  matching and the supplier upload match on names; scrubbing them would defeat the reason for the refresh.
- **Free text about animals, bills and work** (`clinic_visits.notes`, `bills.note`, `bill_lines.description`,
  `maintenance.description`, `procedures.notes` and the other `note`/`notes`/`description` columns in the list above that are
  not on a person table). A number could appear there, but the app never sends anything to free text, so it is a disclosure
  risk rather than a mailing one, and pattern-scrubbing invoice and receipt text would damage what the bills tests read.
- **Public URLs** (`shelter_friends.facebook_url`, `site_content.facebook_url`, `instagram_url`): already published.

**The refusal, made checkable:** a table marked `scrub_expected` refuses (the table row `failed`, the run `failed`, UAT left
as far as it got) unless **(1)** the scrub step ran over that table's batch before the write, **and (2)** after scrubbing, no
value in a scrubbed column still matches an email or a nine-digit run. (2) is what catches a renamed column or a scrub rule
that silently matched nothing. `rows_scrubbed` is the count of rows the scrub changed; zero is legitimate (a table whose
contacts have no email), so it is shown, not judged.

**Still t7's, and named so it is not lost:** columns that name a production login (`started_by`, `created_by`,
`user_roles`, `app_users` and the like) point at `auth.users` rows UAT does not have; they are re-pointed at a UAT login or
left empty where the column allows (the item's head says so), and t7 must list them the same way. Drive file ids are t4.

## Lutan chose this knowingly

**A refresh puts production's residents, contacts, suppliers, donors, bills and visits onto UAT, a second internet-facing
environment, every time it is pressed.** UAT's public site is locked and sign-in is required, but it is still a full second
copy of real people's data. **Lutan chose that knowingly on 2026-12-14**, for the reason he gave on 2026-12-12: *"the intent
of UAT was to test against relatively real data"*, and on 2026-12-13, because tests now need production's residents.

**What (c) covers:** no production login reaches UAT; no email address or phone number on UAT routes to a real person or
to the shelter, so a test that sends mail or a message cannot reach anyone; the scrub happens before the write, so there is
no window in which UAT holds live addresses; a missed scrub stops the run.

**What (c) does not cover:** names, postal addresses, the content of notes about animals and bills, donation amounts and
dates, and the residents' own records are production's own on UAT. A compromise of UAT discloses those. The protection for
them is UAT's sign-in, not the scrub.

## Not done here

No `src/` or `worker/` code (t7), no secret (the UAT write key is Lutan's, t8), nothing applied to UAT or production — 0538
reaches them with the next release, harmlessly, since nothing reads it until t7 ships.
