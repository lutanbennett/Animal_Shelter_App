# Offboarding a shelter that leaves (`#offbd`), 2026-11-30

The procedure is `docs/shelter-offboarding.md`. This file records why each step is what it is, the answer for each of
the five things closing (`0428`, `shelters.archived_at`) deliberately leaves alone, and the two answers that were
Lutan's.

**ANSWERED 2026-12-01, BOTH OF THEM, SO NOTHING IN THE OFFBOARDING PATH WAITS ON ANYONE.** Asked directly, with the
alternatives and what each would cost, he chose both recommendations: **(b) the web address is kept for good and that
name is never given to another shelter**, and **retention: we never delete a leaving shelter's data, and we tell them
so, including that the history log cannot be deleted.** Each section below is corrected in place rather than left
reading as pending. `#offbd` is closed by this.

**Asked by Lutan, 2026-11-30:** *"With the export can you create a backlog item for offboarding a shelter - which would
include as one of it's items a data dump of the shelter data"*.

## What was already built, and reused rather than rebuilt

- **Close / Reopen** is one console press (`0428`). It sets `archived_at` and nothing else. `resolve_shelter_site()`
  then returns no shelter for its addresses, no `x-shelter-id` is sent, and every per-shelter policy refuses its rows to
  staff and public alike.
- **The per-shelter export** (`scripts/shelter-export.mjs`, `#sxyw3`) and its `--prove`.
- **The closed-shelter rulings for the Worker's jobs** (`docs/decisions/2026-11-21-closed-shelter-jobs.md`), enforced by
  `scripts/check-scheduled-jobs.mjs`.

## The five things closing leaves alone

### (a) Drive and calendar credentials: **left in place; every job stops using them; the shelter revokes in its own account**

**What happens:** nothing is deleted. Their files and calendar are theirs. While closed, nothing of ours reads or writes
their Google account: the calendar sweep and poll skip a closed shelter (`#clsjb`), the Drive token check skips it
(`src/lib/google/shelter-drive-tokens.ts` reads `archived_at is null`), and **the Pi's nightly Drive mirror now skips it
too** (this PR, below). The runbook asks the shelter to remove the app's access in its Google account: the cut they can
check for themselves.

**Why not copy `#sndpt`'s disconnect (delete the two credential rows and clear `drive_root_folder_id`):** that pattern is
for a sandpit being **reused by the next customer**, where the old wiring points at the wrong person's account. A leaving
shelter is not being reused. Deleting the wiring would make Reopen incomplete (the Admin would have to Connect again), and
it buys nothing while every job already stops at the closed flag. The disconnect is still the right move if a closed
shelter's key is ever reused; it is not this.

**What it costs the shelter:** nothing. One minute in their Google account if they want the cut.

**Not built: a press to clear our stored copy of the connection.** The credential tables are writable by no login (`0404`,
`0409`), so a press needs a new `product_admin_*` database function, which is a migration, and `supabase/migrations/` is
another stream's this batch. For the planner: a small schema item, "clear a closed shelter's stored Google connection",
product administrator at aal2, refusing an open shelter.

### (b) The web address (`shelter_hosts`, `is_primary`): **ANSWERED 2026-12-01 — keep it, and never reuse the name**

**Lutan, 2026-12-01, choosing between keeping it, releasing it, and releasing it for reuse: keep the address, and never
give that name to another shelter.** So there is no step: closing already leaves the address answering *this shelter is
closed*, and that is now the decided end state rather than an interim one. The runbook's step 9 is "nothing to do".

**The deciding argument was the reuse case, and it is worth keeping because the cheap option looks harmless.** A
donation or animal link the first shelter shared would later open a *second* shelter's site, which reads as one shelter
endorsing another, and whoever follows the link cannot tell. Keeping the name costs nothing on a zone we already hold.
`product_admin_unmap_host` still exists and is still a press; what is settled is that offboarding does not use it.

This was a promise to a departing customer, not a mechanism, which is why it was his and not decided by a stream.

**THE CLOSED PAGE ALREADY EXISTS AND IS RENDERED — CHECKED 2026-12-01, BECAUSE A PEER SESSION FILED BUILDING IT AS WORK
STILL LEFT.** It is not left; the whole chain is in place today and was rehearsed in PR #1954's step 7. In order:
`worker/shelter.mjs` resolves an archived shelter to `{ id: null, site: null, archived: true }`, sends **no** shelter
header (so no rows) and sets `x-shelter-archived: 1`; `src/lib/public-site-request.ts` reads that header;
`src/app/LockedLanding.tsx` renders `t.login.closed` when it is set, which is *"This shelter is closed … Its records
are kept safe"* (`src/lib/i18n/dictionaries/en.ts`), rather than the under-construction copy a locked-but-open shelter
gets. **So "make a closed address answer a plain closed page" is already true**, and an item asking for it would be a
phantom. Recorded here rather than argued, so the next session reads the chain instead of re-deriving it.

**What happens today, and what the runbook says to do until he answers:** the address stays. It answers *this shelter is
closed*; every link anyone ever shared lands on that page; nobody else can take the name; Reopen brings the site back.

**What releasing it would break:** every shared link (posts, adoption listings, printed QR codes) would stop at
*this site is not set up*, or, if the name were later given to another shelter, **land on someone else's site**. For an
address under our domain that second case is the real risk. For a shelter's **own domain**, nothing on our side needs to
change for them to take it back: they point their DNS elsewhere. Unmapping (`product_admin_unmap_host`) is already a press.

**SUPERSEDED 2026-12-01 by his answer above; the question is kept because it states the alternatives he weighed.** It
read: when a shelter leaves, do we (1) keep its address on the *closed* page for good (recommended: costs nothing,
protects their old links, keeps Reopen whole), or (2) release it after some period, and if so, may a released address
under our domain ever be given to a different shelter? **He chose (1), and ruled out reuse outright.**

### (c) Roles and logins: **left alone, on purpose**

A login whose only shelter is closed reads nothing: no header, no rows. Leaving them means Reopen brings the shelter back
with its people. The export does not carry `auth.users` (sign-ins belong to the installation, not the shelter's data),
and the README in the readable copy says so. **A person who asks to have their own account removed** is a separate
request handled for that person; nothing about offboarding needs it.

### (d) `public_site`: **left alone, on purpose**

Untouched so that Reopen restores the website's own setting. Nothing reads it while the shelter is closed, because the
resolver turns the address away first. The website control is `#wbopn`.

### (e) Anything still running: **one fault found and fixed; the rest already skip**

| Runs | Against a closed shelter | Source |
|---|---|---|
| Worker: status alerts, calendar sweep, shop supplier emails, trial notice, translations, label drafts | **Skip it** | `node scripts/check-scheduled-jobs.mjs`, all `ok` on this branch |
| Worker: report-photo retention; database purges (assistant actions, write requests, donor tax ids) | **Still run, on purpose**: a retention purge keeps its promise for a closed shelter | `2026-11-21-closed-shelter-jobs.md` |
| Drive token check (dead-token mail to the shelter's admins) | **Skips it** | `shelter-drive-tokens.ts:57` |
| **Pi: nightly Drive mirror** (`scripts/pi/drive-mirror.mjs`) | **WALKED IT. FIXED HERE: open shelters only** | this PR |
| Status alert rows `driveMirror:<key>` | **No new row for a closed shelter**, because the mirror no longer reports one. A row already stored keeps its last state; the alert code is `plain-alert-mail`'s file this batch and was not edited | `src/lib/status/alerts.ts:396` |
| Pi: database backup (`backup.mjs`) | **Still includes it**: it backs up the whole database, which is what "never delete" needs | — |

**The mirror fault, in plain terms:** a shelter that left and removed our Google access would make the mirror fail every
night (its token refused), which turns the whole Drive-mirror tile red and mails an alert about a shelter that is meant
to be closed. Even before revoking, we would keep reading a departed customer's Drive. Its copy already on the Pi is kept:
the mirror's "gone" pass judges only accounts it walked this run. **This needs the Pi's next release to take effect.**

**For the planner (not filed here):** `check-scheduled-jobs.mjs` covers only jobs the Worker dispatches. The Pi's jobs
(`scripts/pi/`) have no such guard, which is how the mirror was missed.

## Retention: **ANSWERED 2026-12-01 — never delete, and say so**

**Lutan, 2026-12-01, choosing between never deleting, deleting the rest on request, and deleting after a fixed period:
never delete, and say so.** It matches his rule that a shelter is only ever archived, it costs nothing on the free tier,
and an archive that cannot be reversed is a delete by another name.

**What the other two would have cost, so the choice is not re-litigated from the customer's side alone.** *Delete on
request* and *delete after a period* both run into the same wall: `audit_log` refuses deletion by trigger, so either
promise would be **"almost everything"** and would have to be worded that way — or the trigger would have to be
weakened, which is the one thing that makes the log worth keeping. *Delete after a period* also needs a scheduled
deletion nobody has built, and it ends Reopen at the deadline.

**What must not be hidden from a leaving customer:** `audit_log` is append-only by trigger and is never wiped, so their
history stays with us after they go. **That trigger is not weakened, bypassed or given an exception for offboarding.**
The runbook's step 3 carries the wording to the customer, **approved 2026-12-01 and no longer marked as pending**. Its
last sentence — that the history log cannot be deleted — is part of the answer he gave, not a caveat added afterwards,
and the runbook says in terms that it is not optional.

## The readable copy (`--readable`)

**Decided: inside `shelter-export.mjs`, as a flag, not beside it.** The readable copy is built from the very rows the SQL
copy read, so the two cannot disagree, there is still one row filter (`selectSql` in `scripts/lib/shelter-export.mjs`), and
every row is checked again to be the shelter's before it goes in. A separate script would have meant a second read and a
second place for the filter, which is the thing `check-shelter-export.mjs` exists to prevent.

**What it is:** a second age-encrypted file, `<...>-readable.zip.age`, holding one CSV per table that has rows (UTF-8 with
a byte-order mark, so Excel shows Thai correctly) and a `README.txt` naming every file, its row count, and what was left
out. Zip and CSV are written with `node:zlib` alone: no new dependency.

**Left out, and why:**
- **The stored Google connection tables** (`shelter_drive_credentials`, `shelter_calendar_credentials`): encrypted secrets,
  useless to a person and not to be passed round in a spreadsheet.
- **Any column whose name marks a secret** (`*_enc`, `*secret*`, `*_token`, `token_hash`, `password`), named per file.
- **Installation-wide lists** (export treatment `all`: lookup lists, the card catalogue): identical for every shelter.
  They stay in the SQL copy, which needs them to load.
- **Sign-in accounts**: not in either copy.
- **Photos and receipts**: already in the shelter's own Drive.

**Encrypted on our side too:** like the SQL, it is never written in plain. The person doing the handover decrypts it with
`decrypt-backup.mjs`, sends it, and deletes the plain copy (runbook step 5).

**`decrypt-backup.mjs` could not open an export at all until this PR.** It refused anything that was not a `pg_dump`
archive, so the onboarding runbook's "open the export" step would always have failed. It now accepts the two export
files as well and names which it found.

`--prove --readable` adds check **(d)**: the zip is decrypted in memory, every CSV is parsed back, its row count must equal
what the export read for that table, every row's shelter must be this one, and no dropped secret column may be present.
`check-shelter-export.mjs` holds the pure half (what is left out, the CSV and zip round trip with commas, quotes, newlines
and Thai).

## What is a press and what is still a command

| Step | Now | Why |
|---|---|---|
| Close, Reopen | **Press** (already) | — |
| Export, readable copy, proof | Command | Reads through the Supabase Management API with an operator token and, for the proof, starts a throwaway PostgreSQL on the PC. Neither belongs in a Worker request. |
| Decrypt | Command | The private key must never be on the server. |
| Clear our stored Google connection | Not built | Needs a migration (above). |
| Release an address | Press exists (unmap) | **Not used when a shelter leaves** (b, answered 2026-12-01): the address is kept. |

No new card is needed: nothing new was made pressable.

## Proof (dev, 2026-11-30)

**Safety first.** `DEV_SHELTER_ID` is `ab3ecaac-1cf3-4570-ae79-d32f5ed2d13a` (`lanna`): **not touched**, and `lanna`
stayed open throughout (read back). Nothing else was archived. `trial-wipe.mjs` was not used. No production read or press.

1. **A shelter of my own:** `trial-offbd` (*Offboarding proof*, id `aca3f7cd-…`), made through the console's own
   functions (`product_admin_create_shelter`, `…_create_shelter_admin_role`, `…_map_host` to `offbd-proof.invalid`,
   `…_set_shelter_trial`) as a throwaway product-administrator login at aal2, then `trial-sample.mjs --apply` (51 rows: 8
   animals, 3 contacts, 4 vet visits, 4 donations, 1 zone, 3 enclosures). A **fake** Drive connection row was added
   (`FAKE-NOT-A-TOKEN` values) so the readable copy's secret handling had something to leave out.
2. **The proof**, `node scripts/shelter-export.mjs --shelter trial-offbd --prove --readable --env test`:
   ```
   ok   (a) all 124 tables, 1016 rows: the loaded count equals the shelter's count in the source, table by table
   ok   (b) no row of another shelter: 0 rows with a different shelter_id in 115 scoped tables, and 1 row in shelters
        (the source holds 20 other shelter(s); the proof is only worth anything when that is at least 1)
   ok   the source database has a second shelter
   ok   (c) self-consistent: 251 foreign keys between public tables, 0 child rows without their parent
   ok   (d) the readable copy: 15 CSV files and README.txt, 172 rows; each file's count equals the export's, every row is trial-offbd's, no secret column
   PROOF PASSED.
   ```
3. **Closed by the real press**, driven in headless Chrome on `next dev` (port 3009): Product admin → *Offboarding proof* →
   Settings → **Close** tab → **Close this shelter**. The confirm read *"Close Offboarding proof? Its website and its staff
   sign-in will stop working…"*; the answer *"Closed. It takes up to a minute to take effect everywhere. Nothing was deleted."*
4. **Every door shut, nothing gone** (read back): `resolve_shelter_site('offbd-proof.invalid')` →
   `{"id":null,"site":null,"archived":true}`, so the Worker sends no shelter and the website and staff sign-in both find
   nothing. As a signed-in login at aal2 with no shelter header, `residents` of that shelter read **0**. Still stored: 8
   residents, the Drive row, the address. (On `next dev` the shelter comes from `DEV_SHELTER_ID`, not the resolver, so the
   resolver read is the door; that is the function the Worker asks.)
5. **The Drive mirror skips it:** the mirror's own shelter query against dev returned 21 shelters with `trial-offbd`
   **included** before the fix, and 14 with it **not included** after (`lanna` included both times). The mirror itself
   was not run: with no `--env` it reads production's settings.
6. **The handover files:** `--out <scratch folder> --readable` with a throwaway age key wrote both `.age` files. The
   fixed `decrypt-backup.mjs` opened both (*"shelter export (readable zip)"*, *"shelter export (SQL)"*). Windows'
   `Expand-Archive` unzipped the readable copy; `README.txt` names *Offboarding proof (trial-offbd)* and lists 15 files and
   what was left out; `residents.csv` opens with `R-9550 Mango; R-9551 Noodle; R-9552 Pepper`; the fake secret appears in
   **0** CSV files. The plain files were deleted at once.
7. **Put back:** the fake Drive row deleted, then **Reopen** pressed on the shelter's own card; the resolver answered for
   it again (`archived: false`). The throwaway product-administrator row and login (`--label offbd`) were removed;
   `auth.users` holds no `offbd` login. **`trial-offbd` is left OPEN on dev**, holding its 51 sample rows and the address
   `offbd-proof.invalid`, with no Drive connection.
