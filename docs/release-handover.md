# Release handover — after 0.57.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-13-0-57-0.md` is what actually happened; this is the delta since the `0.56.0`
edition, and where the record already says something this cites it.

**`0.57.0` was a MAJOR release that MAILED**, on the instruction *"Let's do a major release, email to
be sent and take note of gaps in test"* — both halves of his one question in his first message. **57
PRs, 25 notes, fourteen migrations, and his deploy took ONE press.** Two touches against a target of two.

## 1. THE MAIL NOW GOES ONCE PER RECIPIENT CLASS. "A MAJOR RELEASE MAILS ONE PERSON" IS DEAD

`#rmaud` shipped in this release and **changed this release's own mail**. `scripts/deploy.mjs` builds one
email per class through `routeReleaseMails`: product administrators get `platform: true` notes alone
under the product's name; each shelter's admins get every other note under that shelter's own name.

**Three emails went out, all to Lutan, and he read all three:**

| Class | Subject | Heading |
|---|---|---|
| product administrators | `[Production] CooperJaidee release 0.57.0` | CooperJaidee |
| shelter `lanna` | `[Production] LCA release 0.57.0` | Lanna Care for Animals |
| shelter `trial-1` | `[Production] T1 release 0.57.0` | Trial 1 |

- **`docs/release-procedure.md` still carries "A major release currently mails ONE person" as a standing
  fact under *Two standing facts*. IT IS NOW FALSE.** Not edited mid-release; **reword it.** The true
  statement is *one email per class that has both a note it may see and a person to send it to*.
- **Count the classes before the deploy, not after.** `node scripts/list-shelters.mjs --env <env>` gives
  the shelter count; the recipient list itself is only readable from the deploy's own output, because the
  admins are read through the Auth admin API at send time. **No allow-listed read-only script lists
  admins per shelter** — the two I tried were dev-only harnesses (record, *A mistake of mine*).
- **Ask him before the deploy whenever the recipient classes change.** He answered the thing no script
  here could: *"I am admin across all three"*, which turned the question into a prediction of three
  emails, written into the record **before** the send and matched in every particular, skip included.
- **Claim the hold narrowly, checked with one `git log`.** The record first said *"`main` did not move
  once"*; a `backlog` merge landed at 15:06Z, seven minutes after the Worker version. The deploy was never
  at risk; the true claim is *nothing moved between the cut's merge and the end of the upload*.

## 2. A DISABLED RELAY IS NOT A DISABLED CODE PATH — USE TEST AS THE DRESS REHEARSAL

**The best thing that happened this release was an accident.** `release-mail-audience`'s plan says the
live send is untestable outside UAT and production, so its routing had unit tests and nothing else.
**That is true of the SEND and false of the ROUTING.**

On test, `RELEASE_MAIL_ENV` is `""`, so the relay refuses every address — **but `deploy.mjs` builds and
routes the mail first and prints what it built.** The test deploy therefore exercised the real path
against the real dev database: **eight classes, 17 addresses, every one skipped, nothing sent.**
**Reuse this on any mail change**: the environment where the mail is off is the safest place to watch the
routing work, and it is already in the deploy you were going to run.

## 3. THE DRY-RUN PREDICTION: RIGHT IN KIND, WRONG IN COUNT

`0526` creates `bills` and `bill_lines`, so later files fail a dry-run that rolls it back. **I predicted
five failures and got nine on UAT and seven on production.** The scan looked only for top-level
statements naming `bills`/`bill_lines`, and missed files depending on earlier ones through other objects.

- **The cross-check that settles it as an artefact is better than the count: `0526` FAILED on UAT and
  PASSED on production**, same file, same content — the only difference being which earlier files were
  already applied. **Use that shape rather than arguing from the message.**
- **The runner's own dependency retry fired sixteen times across the two databases** and reported, per
  file, *"NOT a fault in X: it runs cleanly after …"*, so both dry-runs exited **0**. `0.56.0`'s edition
  recorded that retry never firing; it is now well exercised.
- **Predict the KIND and expect the count to be wrong.** A release that rewrites a table family will have
  more dependencies than a grep finds.

## 4. A `do $$ … $$` BLOCK EXECUTES AT APPLY. A `create function` BODY DOES NOT

**This hole was in my first destructive reading and nearly cost the only real data-write finding.**
Scanning for top-level writes misses a DO block, because its contents sit inside `$$` — and `0526`'s only
data writes live in one. **So the destructive reading is two scans, not one:** top-level statements, **and**
writes inside `do $$`. Everything inside a `create function` body is dormant until something calls it.

## 5. READ THE TABLE THE MIGRATION WRITES, AND CHECK THE ARITHMETIC AGAINST THE FILE

`bill_kinds` went **+2 on production and +1 on UAT**, and `0526` inserts exactly one archived
`unallocated` kind per shelter — production has two shelters, UAT has one. **A count that moves by the
number of shelters is the migration doing what its own DO block says**, which beats a plausible figure.

**`clinic-visit-costs` has a banner telling you to keep its output out of PRs and test plans** — it prints
money and this repository is public. It was run on both databases and its figures are deliberately in
neither the plan nor the record. **Read a check's banner before pasting its output.**

## 6. TEST GAPS: TWENTY PLANS WAITING, AND THAI IS NOW FIFTH RUNNING

Of 50 plans: **none `fail`** (34 `pass`, 14 `pass with accepted defects`, two with an unfilled
placeholder), every unticked line reasoned, `check-test-plan.mjs --base eb2d4c5bd` **exit 0 across the
range**. 21 end `pending:`; one is `0.56.0`'s own paperwork, so **twenty are this release's** — the most
of any release, which is what 57 PRs costs.

- **Thai: 20 of the 25 notes disclose unchecked Thai in their own text.** Fifth release running and the
  largest it has been. **No release can close it.**
- **Two plans merged with the template's unfilled `Result:` placeholder.** `check-test-plan.mjs` passes an
  unfilled plan as *still being written* — the 2026-11-05 decision working as designed — **and nothing
  distinguishes that from a plan that stopped being written and merged.** Filed as `#tpres`.
  **Do NOT "fix" it by making the checker fail an unfilled plan.**
- **Nine plans on `main` carry the placeholder, but only two are new** — six are `#tpcpy`'s copied-plan
  family, already closed at `0.52.1`, and one is the in-flight cut. **Publish the breakdown, never the bare
  count**, or a stream re-discovers six plans whose story is written.

## 7. THE HARNESS WARNING IS NARROWED BY SCOPE, NOT BY PATTERN

`check-test-plan.mjs:317` matches `/\b\d{4}_[a-z0-9_]+\.sql\b/` — **any** migration-shaped name, not a
harness shape. What holds it to three is `for (const file of changed)` at line 314: **only plans in the
diff.** I had this wrong and the Backlog session corrected me.

**The consequence is the opposite of reassuring:** plans naming deliberately fictional files
(`0003_c.sql`, `0999_lint_probe.sql`, `9999_x.sql`) are quiet because nobody is editing them, **so the
first PR to touch one gets a phantom warning.** `#tpres.t3`. **Fourth release running undecided**: either
a harness is committed beside its migration, or plans quote what it proved instead of naming a file.

## 8. SMALL THINGS WORTH ONE LINE EACH

- **The shelter logo on mail: `#mlogo` is DONE, not open — I reported it open from its decision file's
  *"Proved, and not"* section, which is older than the proof.** It was proved 2026-12-10 by a delivered
  production **status-alert** mail carrying `/api/shelter-logo?v=…`. **Read the ITEM, not the decision
  file.** The release mail was the one mail not using the rule, because `scripts/deploy.mjs` cannot import
  `@/lib/shelter-settings`; **Lutan asked for it on reading his three emails and it merged the same day**
  (PR #2366, `f3474a06d`). **Still unproved is `#rmaud.t10`: no RELEASE email has carried a shelter's logo
  yet. The next mailing release is the first that can.**
- **`audit:prod` reads 7 vulnerabilities (3 moderate, 4 high)**; `audit:register` exits 0 on the registered
  `glob` advisory (**11th**). **`terser` still unassessed, second release.**
- **A `CF HIT` returned on one host's post-purge re-check** (`lannacareforanimals.org`), absent at `0.56.0`,
  present at `0.55.1`/`0.55.2`. Bytes identical to the build, so it is the same asset.
- **All three clones' stylesheets are the same size again** (100,097), second release running, though
  `0.55.2` warned they are normally *different*. What means anything is *identical to the build* **within**
  a clone.

## 9. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Both production zones purge with no hand step and exit 0 — seventh release running. Streaks:** no
  `wrangler.jsonc` var changed (**12th**); attached hosts on production are **two** (**5th**); `--secrets`
  not needed, **23 secrets** read from the Worker.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` / `cdeca9cbc4de`),
  unchanged; compare **within** an environment only. **All three databases now read 537 applied / 0
  pending** — the first release in several where they agree.

## 10. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, FOR THE FIFTH TIME

All six builds came from `aa8cc3ba5`. **No pair of SHAs to diff, so the property is satisfied trivially.**
`0.54.2` is the last real pass. **Do not report these five as evidence the check works.**

## 11. THE OLDEST GAPS

- **136 notes across fourteen releases have never been read on `/releases`** (111 before, plus 25). A mailing release carries **its own notes only**, so the three mails covered 25 of 136.
- **The `0.51.0` System status tiles are still unseen on production — THIRTEENTH release.**
- **The two auth-mail Worker secrets are still absent** (23 secrets, re-measured). They gate `#mlogo`'s
  proof as well as `auth-mail-hook` and `reset-link-real-flow`.
- **No read-only check reads the `shelters` table, and none lists admins per shelter** — exactly what the
  mail question needed this release (§1). **`check-translations-unlisted.mjs`'s multi-column blind spot is
  untouched**; no `_th` column was added in `0523`–`0536` (grepped).
