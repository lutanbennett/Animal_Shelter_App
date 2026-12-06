# Release handover — after 0.54.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-06-0-54-0.md` is what actually happened; this is the delta since the `0.53.1`
edition, and where the record already says something, this cites it.

**`0.54.0` was a MAJOR release that MAILED**, on Lutan’s instruction *“lets do a major release, email to
be sent and take note of gaps in test”* — both halves of the one question the runbook reserves for him,
answered unprompted. **35 PRs, eleven notes, ten migrations, one email. Read sections 1 and 2 first.**

## 1. THE PRODUCTION MAIL TITLE WAS FINALLY PROVED — `#w4k9n` (e)

**Taken, and it passes.** `#w4k9n` (e) had been owed since the `[UAT]`/`[Production]` tagging was fixed
a month ago, and no release since then has mailed, so nobody could check it. `0.54.0` mailed, and the
delivered message was read in the mailbox rather than inferred from the deploy log:

| What was owed | What the delivered mail says |
|---|---|
| Title starts `[Production]` | `[Production] LCA release 0.54.0: …` |
| Sender name does not say UAT | display name **`CooperJaidee Production`**, from `releases@lannacareforanimals.org` |
| It reached a person | `sent 1, skipped 1` — delivered to Lutan 2026-12-06T05:47:02Z, 14,943 bytes, all **eleven** notes present |

**Stop carrying it.** The skip is the shelter's own `lannacareforanimals@gmail.com`, refused by the relay
with `E_RECIPIENT_NOT_ALLOWED`, which is the known and expected state, not a failure.

**One thing the mail revealed that nothing else would have, FILED NOT FIXED.** The subject is **422
characters** — `release-mail.ts:31` appends the release’s whole `title`, and titles are now
sentence-length summaries, so about 70 characters are visible in any client and the version survives
while nothing after *“News and photos from the people who a”* does. **A suspicion of mine was WRONG and
should not be re-raised:** `LCA release` is not stale product naming — line 31 uses `names.shortName`,
the *shelter’s* short name, which is what makes the mail the shelter’s rather than the product’s.

## 2. ONE OF THE LAST EDITION’S TWO PLANNER ITEMS IS FIXED — AND THE OTHER IS NOW INVISIBLE

**The red is gone.** `check-production.mjs translations-unlisted` **exits 0 on production AND on test**,
where `0.53.1` recorded the first-ever red on it. **It was fixed on purpose, by a stream in this
release:** `0484` (#2093, `shelter-own-words`) inserts `translatable_labels` rows for the three
`site_content` hero columns `0481` added **and** its own three, and says so in its own header comment.
The last edition asked for exactly that. **Stop carrying it.**

**BUT THE SECOND ITEM IS UNTOUCHED, AND CURING THE SYMPTOM HAS MADE IT HARDER TO SEE.**
`scripts/check-translations-unlisted.mjs` has not changed since the last edition
(`git log afe80284a..HEAD` on that file is empty), so its scanner still requires the **first**
`add column` after `alter table` to be the `_th` one. **Measured on this release’s own files:**

- `0484` adds **six** Thai columns in one multi-column `alter table`. Running the scanner’s own regex
  against that file returns **`[]`** — it sees none of them.
- The CI job still reports **`34 Thai columns declared`**, the same figure as before a release that
  added six. **A count that does not move while six columns arrive is the whole demonstration.** It
  passes anyway, because the columns **are** registered — so the gate is green for a reason that has
  nothing to do with its scanner working.

**What follows for the next release manager:** the live half was the only thing that ever revealed this,
and it is now quiet because the gap it found has been closed. **Keep running it at release time anyway** —
a green `translations-unlisted` job is weak evidence, and there is no red anywhere left to remind anybody.

## 3. A STALE CONSUMER HEADER IS NOW A PATTERN, NOT AN INCIDENT

`0.53.1` recorded it for `0479`/`0480`; **this release recorded it for `0482`**, whose header says
*"none yet. The app half (#adupd, stream adopter-update-form) …"* while **five files under `src/` read the
table and that stream is #2094, in this release.** The shape is always the same: a schema half written one
batch before its app half, both landing in the same release.
`docs/decisions/2026-10-02-migration-consumer-header.md` assumes they land in different releases, and the
warning `apply-migrations.mjs` prints says so itself — *"a reader shipped since, even in the same release,
gets no warning here."* **Neither release fixed it**, correctly: editing an applied migration's header on a
release branch is the out-of-scope work `0.41.1` was pulled up for. **So it is a wording convention to
decide, not a correction to make** — either the header says *"app half in the same release"* when that is
the plan, or the check learns to look. **Two releases running makes it worth the planner's hour.**

## 4. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **A MAJOR cut's mail is provable the same way a minor's absence is: a presence with a control.**
  `majorReleasesSince(previous)` **exactly** the new version, **plus** an older major still found from
  further back — presence alone would be satisfied by a function answering everything. Both shapes are now
  on the record (`0.53.0`/`0.54.0` presence, `0.52.1`/`0.53.1` absence); do not re-derive either.
- **`--verify` needed NO built base again**, because **this cut added no note** — second release running.
  The warning still stands for next time: it depends on whether the cut publishes an owed note.
- **THE DRY-RUN PREDICTION WAS WRONG, AND THE REASON IS WORTH MORE THAN THE PREDICTION WAS.**
  `0.53.1` predicted three failures and got one; this predicted **zero** and got one, and the cut PR and
  the cut's test plan both called it *"MEASURED"*, which it was not. `0486_shelter_colour_scheme.sql`
  failed on both databases — `column "footer_name" does not exist`, its line 73, in the
  `public_site_content` view it recreates — and **`0484` adds that column.** The grep behind the zero
  asked after **tables, views and functions** and never after **columns**, so the release's one dependency
  sat in the one category the method skipped. The apply was clean regardless (all ten `ok`, both
  databases). **The fix is one word: identifiers, not objects** — grep each pending file's identifiers
  against what *earlier pending files* add, columns included. Direction matters: over-predicting is the
  dangerous way round, because it pre-excuses a real failure.
- **`audit:prod` exits 1 and the release is still clean**, fourth release running: `audit:register` judges it exit 0, same one advisory (`glob`, `GHSA-5j98-mcp5-4vw2`), `ws` absent.
- **No `wrangler.jsonc` var changed, FIFTH release running**: nothing went live at a Pi build, so `#flrwh`’s shape could not occur. Measured.
- **The test plans and the gate held, three releases running.** 35 plans, every one with a `Result:` (27
  `pass`, 8 with accepted defects, none `fail`), every unticked line reasoned, **`check-test-plan.mjs`
  exits 0 across the range.** Two wrinkles, neither a defect in the gate: **five unfilled template
  placeholders survive in two merged plans** (`kennel-tag-models`, `shelter-export-job`), reported as
  *still being written* — right mid-flight, wrong on a merged PR, because nothing will fill them in now;
  and two plans cite a migration file that does not exist, which it warns about rather than failing.
- **READING THE MAIL HOOK ON BOTH PROJECTS NEEDS TWO TOKENS.** UAT is on a second Supabase account:
  production's `SUPABASE_ACCESS_TOKEN` answers **403** on UAT's project, and `.env.deploy.uat` carries the
  one that works. **A session reading both with one token records a false absence and calls it a
  measurement.** Both read `hook_send_email_enabled = false` with no URI today.
- **THE STALE APPLIED ROW ON DEV IS CLEARED — `--drift test` is clean again and should stay so.**
  `0482_shelter_own_words.sql` was `0484`'s old number, applied to dev before the stream renumbered it.
  **Verified safe before acting, and not on the runner's say-so:** `renumberedRows` matches on *filename
  suffix only, not content*, so its "looks like" proves nothing — what makes `--forget` safe is that
  `0482` on `main` is `0482_adoption_update_submissions.sql` and that is applied too, so the row named a
  file existing under **no** number and nothing could be re-applied. Then `--forget` and a re-read: all
  three databases now report `No drift`. **If `--drift test` reports a renumbered row again, re-run that
  check rather than trusting the message.**
- **THIS RELEASE COST LUTAN TWO PRESSES, NOT ONE, AND THE SECOND WAS AVOIDABLE.** The backlog chat and
  the release manager share the main checkout. Each `git merge backlog` leaves `main` one commit ahead
  for the ~9 seconds before the push hook lands, and `deploy.mjs`’s guard refuses on exactly that; his
  first press fell inside one. **Ask that session to hold merges before handing him the command**, and
  see `#syncr`, which also names the larger half: the guard runs once, so a merge arriving during the
  ten-minute build is not caught at all.

## 5. TWO CARRIED ITEMS WERE MEASURED AND BOTH TURNED OUT FALSE

Both were about to be copied forward from the `0.53.1` edition. **Read production before you recopy
either.**

- **"No trial shelter exists on production" IS NO LONGER TRUE.** `shelters` holds `trial-1` ("Trial 1"),
  `is_trial = true`, created 2026-12-02, **trial ends 2026-12-09 23:59:59**, `public_site = 'open'`.
  **Every record since `0.51.0` said the opposite**, and `0.53.1` used it to defer
  `trial-host-actions`' note on the reasoning *"a note is owed by whichever release first has a shelter
  behind a trial host."* **That release is `0.54.0`, and it did not write that note** — the deferred-note
  check never raised it, because `trial-host-actions` is not in this release's PR range. **So the rule
  worked and the mechanism did not.** Whoever cuts the next release owes that note, or should decide
  plainly that it is stale.
- **The shelter's own public site is still locked, and the SETTING has now been read** rather than
  inferred from a page: `lanna.public_site = 'locked'` while the deployment-wide `PUBLIC_SITE` is `open`.
  **Five of this release's eleven notes are about public pages**, so most of what shipped is invisible to
  a signed-out visitor until Lutan changes that one setting. **`trial-1` is `open`** — the first
  production shelter whose pages a signed-out visitor can see at all.

## 6. THE RELEASE MAIL'S RECIPIENT LIST READS THE ROLE BY ITS KEY

`scripts/deploy.mjs` builds it with `user_roles?select=user_id,roles!inner(key)&roles.key=eq.admin`:
**it names the role by key**, where Admin has been decided by the `roles.is_admin` column since `0277`,
and it **does not filter by `shelter_id`**. Measured on production before the deploy was handed over,
because on a mailing release a recipient list matching nothing is a silent no-mail.

- **Production holds TWO roles keyed `admin`**, one per shelter (`lanna`, `trial-1`), both
  `is_admin = true` — `roles.key` is unique per shelter, not globally, since `0387`. The query returns
  **three holders → two distinct addresses**: the shelter's own `lannacareforanimals@gmail.com`, refused
  by the relay, and one deliverable. `sent 1, skipped 1` was predicted from this and then observed, so
  the runbook's *"a major release currently mails ONE person"* is now measured rather than assumed.
- **The risk is real but not today's:** a shelter naming its Admin role anything but `admin` has no admin
  in this query, and the deploy prints *"no admin in production has an email; not announcing"* — a
  release that silently does not mail. **Filed for the planner**: read `roles.is_admin`, the column of
  record, and probably scope by shelter. It is not security (it decides who is emailed, not who may do
  anything), so `check-hard-coded-security.mjs` is right to pass it — which is why it needs reading.
