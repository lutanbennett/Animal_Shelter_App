# Release handover — after 0.55.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-08-0-55-0.md` is what actually happened; this is the delta since the `0.54.2`
edition, and where the record already says something this cites it.

**`0.55.0` was a MAJOR release that MAILED**, on the instruction *"Let's do a major release, email to
be sent, note gaps in test"*. **36 PRs, fifteen notes, six migrations, and ONE touch from him.**
Read section 1 first: the item that dominated the last two editions is finished.

## 1. `#dfnrg` IS CLOSED IN THE TOOLING. STOP CARRYING IT

`0.54.2`'s edition said the item had *"two live instances and a worked example of the fault"* and
that option (a), a ledger of answered plans, was the fix. **That fix shipped in `0.55.0`'s own range
as PR #2198, and this cut is the evidence it works.**

The prediction was explicit: `files-storage-allocation` and `storage-flag` *"sit in `0.54.2`'s range,
so `0.54.3`'s check cannot see them."* **They were not invisible.** `check-deferred-notes.mjs` listed
both under *Still waiting on a step, from earlier releases*, read from
`docs/deferred-notes-settled.json`. **The predicted failure did not occur because the cause was
fixed in the same range.**

- **Do not inherit the structural argument again.** The ledger is the mechanism now: answer each
  candidate in `--deferred-reviewed` AND put the durable answer in the ledger (`settled`, or
  `waiting` with what is open).
- **The two backfill instances are still `waiting`**, because `scripts/backfill-file-sizes.mjs` has
  still not been run on production. **Whoever runs it owes both notes in the same change.** That is
  now a tracked line in a file, not a thing to remember.

## 2. ASK FOR THE HOLD AGAIN — AND THE WIDE RACE IS THE REASON

Unchanged from the last edition and worth re-reading once, because the nine-second framing in
`CLAUDE.md` invites the wrong conclusion. **The narrow race fails CLOSED** (`deploy.mjs`'s opening
guard, the ~9 seconds between a `git merge backlog` and the push hook). **The wide race is the whole
build**: the post-build re-check (#2126) refuses if the checkout moved at all since the guard
approved it, and his build is ~14 minutes.

**So ask the session that folds `backlog` into `main` to HOLD before handing him the command**, tell
it that committing to the `backlog` branch is fine, and message it again when the deploy is
confirmed. `0.54.2` was the first release to do it; `0.55.0` did it too, and the proof is the
`deploy: checkout still the one cleared: …, tree clean.` line in his log.

## 3. THE DRY-RUN METHOD: `0.54.2`'S STATED LIMIT IS CLOSED, AND THE NEW TEST IS THE WEAKER ONE

`0.54.2` wrote one honest limit: **no prediction was written before the UAT run**, so UAT was the
instance and production the test. **`0.55.0` wrote one prediction before BOTH runs** — a scan of
what each pending file CREATES against what later files NAME — predicted **zero failures**, and both
databases answered exactly that.

**Do not over-read it.** This batch had **no cross-file dependency at all**, so a clean result proves
the scan does not *invent* one; it does not prove the scan *finds* one. That half was proved on
`0.54.2`'s column case. **Three releases, three shapes. Keep writing the prediction down before the
run and keep it the safe way round** — over-predicting failures pre-excuses a real one.

## 4. A WORKED EXAMPLE OF "MEASURE THE WORKER, DO NOT READ THE ITEM"

`auth-mail-hook`'s deferred note had rested for days on two conditions with only the first measured,
and `#lnkbr` said in writing that **the next release manager decides it by reading the Worker
environment**. Done: the Supabase hook **is** registered, and **`SEND_EMAIL_HOOK_SECRET` and
`RESEND_API_KEY` are both absent** from production's 23 Worker secrets, so the route refuses every
call and Supabase still sends the auth mail itself.

- **No note is owed**, and the answer is in the ledger **with the measurement**, so it is inherited
  as a reading rather than a question.
- **The two secrets being unset is a real open item and NOT a release's job.** Nobody asked this
  release to set them. If you are tempted, that is `0.41.1`'s rule.

## 5. TWO NEW THINGS THIS RELEASE PUT IN FRONT OF YOU

- **A dev-only tenancy finding, filed and not fixed.** `check-tenancy-catalogue.mjs --env test
  --strict --tenant-role rls_definer` exits 1 on `view:public.public_site_content owner=postgres`.
  **Production is `0 flagged`.** No file in this release touches that view; `0441` was the last to
  re-own it and `0481`/`0484`/`0486` each `create or replace` it without re-owning, so the two
  databases diverged by how they were applied, not by what was. Both read 504/0 with no drift,
  because ownership is not in `schema_migrations`. **Expect this exit 1 on dev until a migration
  re-owns it.**
- **`0502` gave every shelter its own subdomain, so the `attached hosts` line is long now.** The
  backfill is insert-only and skips any host another shelter has held, but on production the new rows
  are marked `attach_to_worker`, so **a Worker deploy attaches more than `0.54.2`'s single host.**
  That is expected, not a fault. Sign-in was already covered by the wildcard
  `https://*.cooperjaidee.org/auth/callback` entry.

## 6. WHAT THE RELEASE MAIL ACTUALLY CARRIES — READ THIS BEFORE CLAIMING THE GAP NARROWED

`buildReleaseMail` is handed `majorReleasesSince(previous)`, so **the mail carries the notes of the
releases newer than what was live, and nothing older.** Here that was `["0.55.0"]` alone: **15
notes.**

**So a mailing release narrows the unread-notes backlog by its own notes only.** Before this release
74 notes across nine releases had never been read on `/releases`; this one adds 15 that WERE
delivered, and the other 74 are narrowed only if the link in the mail is followed. The last two
editions called a mailing release *"the next cheap chance"* — **it is cheap, but it is 15 of 89, not
a clearance.** Say it that way in the next record.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **`#dfnrg`** — section 1. Closed in the tooling.
- **The purge caveat** was deleted in `0.54.2`'s own PR; `0.55.0` purged both production zones again
  with exit 0. A real `NOT PURGED` or `REFUSED … 10000` still means what it says.
- **`#ckast` still matters at release time**, unfixed: `check-assets.mjs`'s `fail()` sets
  `process.exitCode` without stopping, so **read its EXIT CODE per Pi clone, not only its `ok` line.**
- **TWO SHAs IN ONE RELEASE IS NORMAL AND THE PROPERTY IS CODE IDENTITY.** Do not report SHA equality
  and do not chase it; production's `/api/version` SHA is its **Pi's** build.
- **`audit:prod` exits 1 while the release is clean — SEVENTH release running**; `audit:register`
  exit 0 on the one registered `glob` advisory. Not a discrepancy to reconcile.
- **No `wrangler.jsonc` var changed, EIGHTH release running.** Re-run after any mid-release merge
  that touches `scripts/lib/runtime-config.mjs`.
- **`--verify` needed no built base again, FIFTH release running**, because the cut added no note.
- **`--secrets` is not needed**, established by reading the Worker (23 secrets, both Cloudflare names
  present).

## 8. TEST GAPS, AND ONE THAT CANNOT CLOSE YET

**Nine of 34 plans end `pending:`**, every `Result:` is a pass or a pass with accepted defects, and
`check-test-plan.mjs` exits 0 across the range — the gap is people-looking, not correctness. The
record lists all nine. One needs separating, because it reads as though a mailing release should
close it:

**`shelter-logo-on-mail` waits on a delivered mail showing a shelter's logo, and a mailing release
does NOT close it.** The release mail is a **platform** mail, not one of the shelter emails the note
is about; and the note's own precondition is *a website open to the public*, while
`lannacareforanimals.org` still answers with the *under construction* banner. **It cannot be closed
on Lanna until its own Website setting is opened**, which is Lutan's to change.

## 9. ONE SMALL PROCESS SLIP, MINE

The gates run was piped through `tail -25`, which discarded the `typecheck`, `lint` and `test`
timing lines — **the exact trap the runbook names for `tail`.** All four exit codes were still read
from the closing `gates: typecheck=0 lint=0 test=0 build=0` line, so nothing went unverified, but
three durations were lost and the pipeline's own status was useless. **`tee`, never `tail`, even for
a gates run.**

## 10. THE OLDEST GAPS, UNCHANGED

- **The four System status tiles from `0.51.0` are still unseen on production — NINTH release.**
- **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched**; no file in this
  release added a Thai column.
