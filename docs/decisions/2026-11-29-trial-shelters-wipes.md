# Trial shelters (`#sndpt`), second half: the sample set, the two wipes and the soft-expiry notice

**Date:** 2026-11-29 · **Stream:** `trial-shelters-wipes` · **Migration:** `0452_trial_sample_rows.sql`
· **First half:** `docs/decisions/2026-11-29-trial-shelters.md` (`0451`, the flag and the console)

Lutan's design (settled 2026-11-28, not to be put to him again): *"I need the ability to either wipe sample data (if the
shelter is keeping the site) or wiping all non sample data (so I can reuse the sandpit)"* and *"The 7 day expiry should be a
soft expiry which emails me"*. **Nothing destructive runs on a schedule**: the notice only sends a mail; both wipes are
commands he runs.

## What shipped

| Piece | Where |
|---|---|
| The registry | `0452`: `trial_sample_rows (shelter_id, table_name, row_id)`. RLS on, no policy, no right for anon or authenticated. |
| The sample set | `scripts/lib/trial-sample-content.mjs`: 8 invented animals (5 dogs, 3 cats), 20 weights, 8 intake placements, 4 vet visits (2 past, 2 booked), 3 contacts, 4 donations, 1 zone and 3 enclosures. **51 rows. No real animal's record or photo.** |
| The seeder | `node scripts/trial-sample.mjs --env <env> --shelter trial-N [--apply]` |
| The wipes | `node scripts/trial-wipe.mjs --env <env> --shelter trial-N --sample \| --all-but-sample [--apply --confirm <n> --export-dir <dir>]` |
| The notice | `worker/trial-notice.mjs`, a stage on the Worker's 15-minute cron, watched as the `trial-expiry` writer |

## The registry records EVERY row the seeder writes, not only the top-level ones

The item said only top-level rows need recording, because a resident's weights and visits hang off it. That is true for
one direction only. *Wipe everything but the sample* deletes every row **not** on the list, so a sample resident's weights
must be on the list too, or the reuse wipe would delete them and leave the sample animals without their history.
So the seeder refuses any shelter that already holds content, writes the sample, then records **every content row now in
that shelter** in the same transaction, plus the sample zone and enclosures by id. Rows are identified by their primary key
rendered as `row(pk…)::text`, the same form for every table, so tables keyed on something other than `id` work the same way.

## The two wipes, and what each refuses

Both are **the one list read in two directions**, through one script, so there is one mechanism to get right.

**In order, every time:** refuse by name (`lanna`, or any key not shaped `trial-<x>`, before an environment is even
loaded) → the shelter must exist once and be flagged `is_trial` → it must have a recorded sample → **name every row** that
would go → refuse if a row that stays points at one that goes through a `NO ACTION`/`RESTRICT` key → rehearse the whole
delete inside a transaction and roll it back, printing the exact count → on `--apply`, **export first**
(`shelter-export.mjs`, age-encrypted; any failure stops it) → run the same transaction and **commit only if it removes
exactly `--confirm` rows**, otherwise roll everything back.

**The keep-and-clear line is the one `reset-test-data.mjs` draws**, moved unchanged into `scripts/lib/keep-and-clear.mjs`
so both read it (that script's refusal of UAT and production is untouched). Only content goes. Zones, enclosures, reference
lists, roles and role assignments stay. Also never touched: the shelter's addresses, its Drive and calendar wiring, the
registry, `retention_runs`, `merch_exchange_rates`, and `audit_log`, which is append-only by trigger. **These scripts never
switch an audit guard off.**

**What the reports show the person running it:**
- *Sample wipe:* the sample zone and enclosures it **kept**, to rename or remove once nothing real is in them; any row of
  theirs that **loses a link** (`ON DELETE SET NULL`, e.g. their donation recorded against a sample contact keeps its donor
  name but loses the contact).
- *Reuse wipe:* **every login that still holds a role in the shelter**, because the wipe does not remove the last
  customer's access (`user_roles_keep_an_admin` guards the last Admin login, and taking access away is the console's job);
  and the last customer's own zones and enclosures, which are on the keep side.

## Two faults in the export, found because the wipe refused to run without it

`shelter-export.mjs` was refusing on **every** database, so no shelter could have been exported:
1. `platform_content` (`0441`) had no `exportTreatment` in `docs/tenancy-shared-tables-registry.json`. It is the product
   site's text and belongs to no shelter: now `none`.
2. `0448` (`shelter_hosts`) and `0450` (`write_requests`) made a blank shelter mean **the platform front door**, but the
   export still refused any blank-shelter row. Those two tables' blank rows belong to no shelter and are now neither exported
   nor a reason to refuse (`PLATFORM_NULL_TABLES` in `scripts/lib/shelter-export.mjs`). Every other table still refuses.

## The notice never skips silently

`#alrth` found every scheduled job on UAT doing nothing for weeks, each reporting *skipped* (which counts as healthy). This
stage reports **failed**, never skipped, whenever a trial is due and is not mailed: mail off in that environment, no product
administrator with an email, every send refused, or no database settings. A failed run turns the System status *Scheduled
jobs* tile red (it is listed in `EXPECTED_WORKER_WRITERS`, so a missing run also goes stale) and is retried every tick.
When nothing is due it says so and names the next end date. It does **not** depend on `STATUS_ALERT_SITE`: it reads the
database over REST and sends through the Worker's own `RELEASE_MAIL` binding, the same guard as the release mail.

**Recipients are the product administrators** (`product_admins`, emails through the Auth admin API), never `adminEmails()`.
It sends once per end date: `shelters.trial_notice_sent_for` (`0452`) holds the date it mailed about, so **moving the end
date on the console re-arms it** with no other step. It deletes nothing.

## The flag still decides nothing

Re-ran the first half's harness (`supabase/harness/shelter_trial_flag.sql`: *HARNESS OK*, no policy or other function reads
`is_trial`) and added `supabase/harness/trial_sample_rows.sql` (*HARNESS OK*: no login reaches the registry; no policy,
function or view reads it or `trial_notice_sent_for`). `is_trial` is read only by operator scripts and the Worker. The
scripts' refusal of a non-trial shelter is a guard on a destructive tool, not a permission on a login.

## How a trial visitor signs in: NEEDS LUTAN'S DECISION, nothing built

The console's existing *create a login* press (`createShelterAdminLogin`) makes a login **with a one-time temporary
password** that the product administrator passes on. That conflicts with two things already settled: **no password is
issued by hand**, and **Google sign-in is the only way into production**. **Recommended:** the visitor signs in with Google
using the address they enquired with, so the press would create the login and its Admin link without a password. Whether
password sign-in is enabled on production at all was **not established** here. Building either way would have been a guess.

## Deliberately not done

- **`audit_log` is kept by both wipes.** On a reused sandpit the next customer's Admin could read the last customer's
  history if they hold the card that shows the log. Clearing it would mean switching off an append-only guard in production,
  which is a security decision that is his, not a tidy-up. Recorded on the backlog item.
- **Drive files are not touched** by either wipe. A kept shelter's files stay reachable. A reused sandpit keeps the last
  customer's uploaded files in its Drive folder.
- **No console buttons for the wipes.** They are commands, because the export, the named-row dry run and the typed count
  are the safety. A button would need the same three steps.

## Proof (dev, 2026-11-29, on a throwaway `trial-wipe-proof` shelter)

- **Refusals:** `lanna` (by name), `test-shelter-2` (not a trial key), re-seeding a seeded shelter, a wipe whose export
  could not run (twice: no age recipient, then the export fault above), and a `--confirm` of 3 against a real count of 4
  (export taken, transaction rolled back, 9 residents still there).
- **A NO ACTION reference refuses:** a weight the trial user recorded on sample *Mango* blocked the sample wipe, named
  with its row, and nothing ran.
- **Reuse wipe, applied:** removed exactly their 4 rows (their dog, its placement, the weight on Mango, their contact). The 8
  sample animals and all 51 registry rows stayed.
- **Sample wipe, applied:** removed exactly the 47 sample content rows. Their own cat *Kati* and her placement **in a sample
  cattery** stayed. Their donation against a sample contact stayed, with its link cleared as the dry run said. The 4 sample
  zone and enclosure rows stayed and were listed.
- **Notice:** 8 unit tests (`worker/trial-notice.test.mjs`) cover every outcome. Its run on test is recorded in the test plan.

## What is left for Lutan, in order (production; continues the first half's list)

6. **Decide how a trial visitor signs in** (above).
7. On each trial shelter, seed the sample: `node scripts/trial-sample.mjs --env production --shelter trial-N`, read it,
   then add `--apply`.
8. When a trial ends you get the mail. Then either **keep**: Stop the trial on the console and
   `trial-wipe.mjs … --sample`; or **extend**: move the end date; or **not interested**: `trial-wipe.mjs … --all-but-sample`,
   remove their login on the console, and seed nothing (the sample is still there).
9. **The notice only mails on an environment whose mail is on** (UAT and production). Production's `RELEASE_MAIL` is on.
