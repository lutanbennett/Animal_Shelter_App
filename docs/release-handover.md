# Release handover — after 0.55.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-08-0-55-0.md` is what actually happened; this is the delta since the `0.54.2`
edition, and where the record already says something this cites it.

**`0.55.0` was a MAJOR release that MAILED**, on the instruction *"Let's do a major release, email to
be sent, note gaps in test"*. **36 PRs, fifteen notes, six migrations — and THREE PRESSES from him against a target of one.**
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

## 2. THE HOLD IS NOT THE CONTROL. IT COST LUTAN THREE PRESSES TONIGHT

**Read this before you copy `0.54.2`'s advice, because `0.55.0` followed it and still lost two
presses.** The mechanism is in the record; the short version is that asking sessions to hold `main`
is neither sufficient nor free.

- **It depends on knowing the live sessions.** The first failure was a **Planner session that did not
  exist** when the hold was taken — `/plan-day` step 1's daily sync, whose opening move is
  `git merge backlog`. An earlier Planner had been held and had since been archived.
- **The act of asking is itself a trigger.** A "please hold `main`" message **starts a turn** in a
  session that works in the shared main checkout. **Both failures happened inside turns this
  session's own messages started**, and the third press succeeded only after it stopped messaging
  anyone.
- **The second failure was the release manager's own doing**, and it is the best evidence there is:
  the commit that killed it was **the backlog item written to describe this race**, filed on my
  instruction after the Backlog session had warned me that filing it would reopen the race.

**What to do instead, until the two fixes land:** take the hold if you like, but **do not treat it as
protection**. Say plainly to Lutan that a merge during his ~14-minute build will refuse the deploy and
cost a press, press when the other sessions are idle, **and then stop messaging them**. The refusal
fails closed — nothing is built wrongly, uploaded or mailed — so the cost is his time, not a bad
release.

**The two fixes, both filed, and they compose:** `#dprac` makes the post-build re-check ask whether
any of the **build's inputs** moved rather than whether `HEAD` moved (framed as inputs because the
real hazard is a **torn build**, not a different SHA); and `/plan-day` step 1 refuses to start while a
`deploy.mjs` or OpenNext build is running, the way `guarded-install.mjs` already does. **Both of
tonight's moves were `docs/backlog.md` and `docs/backlog-names.json` only, so neither refusal needed
to happen.**

**Two things NOT to reach for, both read before being ruled out:**

- **`--ref <sha>` does not pin anything.** It only asserts the build's `HEAD` matches the named
  commit and bails if not. Under a moving `main` it fails *earlier*, not better.
- **`--skip-build` on production needs the bundle proved first, and tonight it failed that.** The
  leftover `.open-next` held dev's project ref in more files than production's (1358 v 1059) in a
  checkout that had run test and UAT deploys the same day. It may be innocent, but the failure mode
  is production reading the dev database.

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
  **Measured with `--plan` rather than guessed: it is TWO** — `lanna.cooperjaidee.org` and
  `trial-1.cooperjaidee.org` — because production holds one shelter plus one trial. **Expect the list
  to grow by one per shelter, not to explode**, and read it with `deploy.mjs --env production --plan`,
  which prints the exact `--domain` arguments and costs nothing. Sign-in was already covered by the wildcard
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
- **The purge caveat stays deleted**; `0.55.0` purged both production zones with exit 0 again. A
  real `NOT PURGED` or `REFUSED … 10000` still means what it says.
- **`#ckast` is unfixed and still matters**: read `check-assets.mjs`'s EXIT CODE per Pi clone, not
  only its `ok` line. All three read 0 this release.
- **TWO SHAs IN ONE RELEASE IS NORMAL; THE PROPERTY IS CODE IDENTITY.** Production's `/api/version`
  SHA is its **Pi's** build — do not report SHA equality or chase it.
- **Streaks, all still running:** `audit:prod` exits 1 on the one registered `glob` advisory while
  `audit:register` exits 0 (**7th**); no `wrangler.jsonc` var changed (**8th** — re-run it after any
  merge touching `scripts/lib/runtime-config.mjs`); `--verify` needed no built base (**5th**).
- **`--secrets` is not needed** — 23 secrets, both Cloudflare names present, read from the Worker.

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

## 9. THE OLDEST GAPS, UNCHANGED

- **The four System status tiles from `0.51.0` are still unseen on production — NINTH release.**
- **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched**; no file in this
  release added a Thai column.
