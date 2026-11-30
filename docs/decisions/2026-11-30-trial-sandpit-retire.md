# Trial shelters (`#sndpt`), third part: a used sandpit is RETIRED, the reuse wipe disconnects the Drive, and the pool is refilled at conversion

**Date:** 2026-11-30 · **Stream:** `trial-sandpit-retire` · **Migrations:** `0453_trial_retire_and_replace.sql`, `0454_trial_retire_reads_its_own_rows.sql`
· **Earlier halves:** `2026-11-29-trial-shelters.md` (flag, console), `2026-11-29-trial-shelters-wipes.md` (sample set, wipes, notice)

## His answers this builds (settled; not to be put to him again)

- **(a) A finished sandpit is ARCHIVED and a fresh trial shelter created.** He was offered a targeted bypass of the append-only
  `audit_log` guard so that a sandpit could be wiped and reused, and **chose not reusing**.
- **(b) A reuse wipe DISCONNECTS the Drive.** Delete nothing of theirs; clear the wiring.
- **(c) The pool is REPLACED AT CONVERSION**, in the same sitting, not when it runs dry.
- **(d) How a trial visitor signs in: a Gmail account, Google sign-in, no password.** Recorded here because the item said the
  file was owed by this pull request. **The press that creates such a login is NOT built here** (see "Not done").

## Why retire, not reuse (the reasoning, not just the outcome)

A reused sandpit carries the last customer's history into the next customer's hands. Most of it the reuse wipe can remove, but
`audit_log` is append-only by trigger (`0121`), so on a reused sandpit the next customer's Admin could read who the last
customer was and what they did. Clearing it means switching off an append-only guard **in production**, which turns a tamper
-evident log into one that has a documented way round it. Retiring costs nothing comparable: a shelter is only ever archived,
never deleted (his rule), archiving is already built and reversible (`0428`: it touches `archived_at` and nothing else), and a
new shelter is cheap to make. So the clean slate comes from a **new shelter**, and the old one's log stays complete and closed.

## What "retired" means in code

Archiving a shelter already exists: `0428`, `shelters.archived_at`. It touches **nothing but that column**. The rows, photos,
Drive folder and credentials, roles, logins and `audit_log` all stay. An archived shelter is unreachable because
`resolve_shelter_site()` returns no shelter for it, so no `x-shelter-id` is sent and every per-shelter policy refuses its rows.
Its staff cannot sign into it, and its site does not answer. Unarchiving brings it back exactly as it was.

**Retire** (`product_admin_retire_trial`, console button *Retire this sandpit* on the Close tab) does three things in one transaction:

1. It makes a fresh sandpit through the console's own functions: the next free `trial-<n>` key (counting archived shelters too, so
   a key is never reused), *Trial <n>*, its Admin role (holding no cards), the defaults (`seed_shelter_defaults`) and `is_trial`
   with no end date.
2. It **moves the old sandpit's address(es)** to the new one, with the attach flag and primary mark. So `trial-1.<domain>` keeps
   answering, now for the fresh shelter, **and no Cloudflare step is needed.**
3. It archives the old one. `is_trial` stays true on it as history. The expiry notice skips archived shelters.

**The pool immediately afterwards:** the same number of open sandpits (five on production) on the same addresses. One more
archived shelter holds the finished trial, complete and unreachable. The console's *Show closed* list shows it.

## The reuse wipe disconnects the Drive and calendar (answer (b))

`trial-wipe.mjs --all-but-sample` now also deletes the shelter's `shelter_drive_credentials` row and its
`shelter_calendar_credentials` row, and clears `shelters.drive_root_folder_id`. The console then shows Drive and calendar as
*not started*, and the next Admin presses Connect and gets a folder in their own account. These rows are deleted in the same
transaction as the content and are not part of the confirmed count, which stays content rows only. The dry run names them
under *DISCONNECTED*, with the account email.

**Deliberately NOT cleared:** anything in the customer's Google account (their files and calendar stay theirs); the addresses;
`audit_log`; `trial_sample_rows`. **The keeping wipe (`--sample`) is unchanged.** A shelter that stays keeps its files reachable.

**Retire is the route; the reuse wipe is the fallback.** It is proven and kept in case he ever chooses to reuse one. The
console offers only Retire.

## Replace at conversion (answer (c))

*Stop the trial* is now **Convert to a live shelter** (`product_admin_convert_trial`). In one transaction it clears `is_trial`
through `0451`'s function (nothing else about the shelter changes, and its address and key stay) and makes the replacement
sandpit as above. It then maps **one new address**, `trial-<n>.<the domain the converting shelter's trial address used>`, marked
`attach_to_worker`. The console then attaches it at Cloudflare immediately **if `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set**. Otherwise
it says the next deploy will attach it. If the converting shelter has no `trial-…` address, the replacement is made without one
and the message says so.

**THE STEP WAITING ON THE TOKEN:** only the immediate attach of the replacement's new address. The token is set in no
environment (measured by the planner 2026-11-30), and creating it is a Cloudflare dashboard action of Lutan's. Until it exists,
the conversion and the replacement are complete and the address is recorded, but it answers only after the next Worker deploy.
Once the token is set, the same press attaches it at once with no deploy. Retire never needs it.

## A fault in the seeder, found by this work

`trial-sample.mjs` refused every shelter that had been through the console's **Seed defaults**: that press writes the shelter's
one `site_content` settings row (a table with no primary key), and the seeder counted it as the customer's content. The first
half's production steps (Admin role, Seed defaults, then seed the sample) therefore could never have completed. The seeder now
counts only keyed tables, and asserts that the seed leaves every key-less table's count unchanged.

## A fault in 0453, found by pressing the button

Pressed on dev in a real browser, Retire archived the sandpit and made the fresh one **but moved no address**. `0453` read
`shelter_hosts` before scoping the call to the sandpit, so the per-shelter policies hid every row from a console call. Convert
had the same flaw. The harness had passed because it ran as the database owner, where no policy applies. `0454` reads the rows
scoped to the trial shelter, and the harness (`supabase/harness/trial_retire.sql`) now calls both presses **as an authenticated
login from a request naming no shelter**. It failed against `0453` and passes against `0454`.

## No flag gates anything

Nothing added reads `is_trial`, a role key or any flag to grant or deny. Both presses sit inside the console's existing
`canWrite` and ask the same gate as every console write: product administrator at aal2. The database functions are the gate.
They are recorded under `outsideTheCardSystem.productAdmin` in `docs/hard-coded-security-registry.json`, as every earlier
product-admin function is. `check-hard-coded-security.mjs`: *no coded security outside the Admin bypass*. The harness re-asserts that
no other function or policy reads `is_trial`.

## Not done

- **The sign-in press for answer (d).** The console's *create a login* still issues a temporary password. A press that creates a
  login and its Admin link **with no password**, for the visitor to sign in with Google, is build work for its own stream. For
  the planner to file.
- **The reuse wipe clears `site_content` whole** (no primary key; that is the second half's design). On a reused sandpit, the
  next customer would find no site settings row. With retire as the route this rarely matters. For the planner to file only if
  reuse is ever used.

## What is left for Lutan, in order (production; this replaces steps 2, 7 and 8 of the earlier files)

1. The release carrying this PR applies `0453` and `0454` and deploys (the production Worker deploy is his).
2. Create the five sandpits as before (Add shelter → Admin role → Seed defaults → address `trial-N.<domain>` → Mark as a trial),
   and seed each: `node scripts/trial-sample.mjs --env production --shelter trial-N`, read it, then add `--apply`.
3. **When a trial ends and they are keeping it:** press **Convert to a live shelter**, then
   `trial-wipe.mjs --env production --shelter trial-N --sample` (dry run, then `--apply`). Seed the replacement it names.
4. **When they are not keeping it:** press **Retire this sandpit**, then seed the fresh sandpit it names. Do not use the reuse wipe.
5. **Create `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`** on production, so that a conversion's new address answers without waiting for a deploy.

## Proof (dev, 2026-11-30)

- **Harness** (`supabase/harness/trial_retire.sql`, rolled back): refusals with no claims, at aal1 and on a non-trial shelter;
  retire keeps every row, archives, moves the address with its attach flag and primary mark, and refuses a second retire; convert
  clears the flag, keeps the address, and makes the next `trial-<n>` with its address marked to attach. It failed against `0453`
  (*old sandpit still has an address*) and passes against `0454`.
- **Driven in headless Chrome** as a product administrator at aal2 on `next dev` in platform mode: **Retire** on `trial-7`
  (address `trial-7.proof.invalid`) answered *Retired. A fresh sandpit, trial-8, now answers on this address*. Read back:
  `trial-7` archived, no address; `trial-8` open, a trial, holding the address, with an Admin role. **Convert** on `trial-8`
  answered *Converted … the new sandpit is trial-9 at trial-9.proof.invalid*, with the no-token note. Read back: `trial-8` no longer
  a trial and keeping its address; `trial-9` a trial at `trial-9.proof.invalid`, marked to attach. Then `trial-sample.mjs --apply` on
  `trial-9` seeded 51 rows.
- **Reuse wipe** on a throwaway `trial-reuse-proof` holding fake Drive and calendar rows and a folder id: the dry run named them
  under *DISCONNECTED*. An `--apply --confirm 2` against a real count of 1 rolled back with the wiring intact. `--confirm 1`
  removed the customer's one animal and the wiring (0 Drive rows, 0 calendar rows, folder null). The 8 sample animals and 51
  registry rows stayed.
