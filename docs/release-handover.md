# Release handover — after 0.59.2

This outranks nothing. `docs/release-procedure.md` is the runbook and `docs/releases/2026-12-22-0-59-2.md` is what actually happened. **This replaces the `0.59.1` edition.**

**All figures measured at `origin/main` = `a44c489a665d`, the deployed SHA.** A dated reading, not a standing fact: re-run each command before quoting it.

## 1. THE ONE THING YOU MUST NOT LET THROUGH: A NEW DEFINER FUNCTION LEFT OWNED BY `postgres`

**The strict tenancy lint went from `0 flagged` to `1` in this release, and the release manager found it rather than the nightly telling anyone.**

```
check-tenancy-catalogue.mjs --strict --tenant-role rls_definer
FLAG rule 2  function:public.shelter_time_zone  owner=postgres
1 flagged (0 views, 1 functions, 0 tables missing definer_all), 44 allowed by name, 0 stale
```

`0597` turned `shelter_time_zone()` from an `immutable` constant into a `SECURITY DEFINER` function and left it on `postgres`. **Its two siblings got it right** — `0595` and `0596` each added their own allow-list entry, which is why the count went 42 → 44 — so this is one migration's omission, not a gap in the rule.

- **It is not a leak**: no arguments, one column, `current_shelter_id()` only. It is excess power, not exposure.
- **A stream is planned for the fix** (`time-zone-function-owner`, migration `0599`). **If you meet it still flagged, it has not merged.**
- **THE TRAP IN THE FIX, and it is the reason the release did not do it inline:** re-owning makes the function read `shelters` through `definer_all` instead of past RLS, and if that read fails it returns the `Asia/Bangkok` fallback **silently**. Every shelter is `Asia/Bangkok` today, **so a test on a Bangkok shelter passes whether the read works or not.** Any proof must set a different zone inside `begin … rollback` and call it as `authenticated` **and** as `anon` with a shelter header.
- **What to copy for next time:** a migration that makes a function `SECURITY DEFINER` must, in the same file, either re-own it to `rls_definer` or add its allow-list entry with a reason. The lint runs at release time and the nightly runs at night; neither is in CI, so nothing stops it at the PR.

## 2. THE RELEASE MANAGER'S OWN MISTAKE, WORTH ONE LINE SO IT IS NOT REPEATED

`node scripts/deploy.mjs --env test 2>&1 | tee <log> | tail -0` exited **1** with a **0-byte log**, having built and uploaded **nothing**. `tail -0` exits at once, `tee` dies on the broken pipe, node's write fails. Re-run writing straight to the file, it went through first time.

The runbook already forbids piping a deploy through `tail` — for the *other* reason, that `tail` discards the head of the log. **This is a second way to get it wrong and it fails harder:** the known fault loses information, this one loses the command and reports a failure that never happened. **`> <log> 2>&1` is the safe form.**

## 3. GAPS IN TEST — HE HAS NOW ASKED FOR THESE BY NAME THREE RELEASES RUNNING

*"not down gaps in test"* (`0.59.2`), *"take note of gaps in test"* (`0.59.1` and `0.59.0`). **Treat it as a standing expectation.** Count the `pending:` manual lines in the range and list them by what each waits for.

For `0.59.2`: **7 of 21 plans**, none a failure. **Four of the six feature rows are "somebody must look at this screen", and three of those screens this release changed.** The seventh is `record-0-59-1` — so **the manual gap is now two releases deep, not one**, and that compounding is the thing to say out loud rather than re-listing names.

## 4. THE VERSION-NUMBER TRAP FIRED AGAIN AND THE RUNBOOK HANDLED IT AGAIN

*"lets do a minor release, no email"*. In his usage *minor* is the middle-number bump, which here is the bump that **mails**. **The runbook's rule settles it and still needs no change: ask about the email, derive the version and the flag from that answer.** `major: false`, `0.59.2`, and fifteen previous releases agree with the shape. **Do not put the two words back to him as options.**

## 5. MAIL WAS AGAIN EXERCISED ONLY IN THE NEGATIVE — FOUR RELEASES NOW

Nothing has mailed since `0.59.0` (2026-12-19). The subject-and-sender check (production mail must say `[Production]`, sender must not say *UAT*) therefore has **no new reading** for the third release running. Not a regression; a gap in the evidence that closes the moment a major release follows.

**What was proved, and is worth copying:** the absence was asserted from **five** independent places rather than inferred from the flag — `majorReleasesSince("0.59.1")` is `[]`; `--plan` said *not a mailing release* on all three; each of the three deploys said *so no email*; and **no `release mail for …` line in any of the five logs**, which is the positive absence rather than a deduction.

## 6. WHAT WAS UNUSUAL THIS TIME AND MAY NOT BE NEXT TIME

- **Production was the only database behind.** Test and UAT both read `599 applied, 0 pending` *before* the cut, so only production needed the six. **Read `--status` on all three rather than assuming production is the one that lags** — that assumption has been right for twenty releases and was wrong about test and UAT here.
- **The dry-run was clean on every file.** No `FAILED`-that-is-really-a-dependency-artefact to read past, for the first time in several releases. **Do not conclude the artefact is gone** — it appears whenever one pending file depends on another, and this range simply had none.
- **Nothing in the range was one-way or destructive**, so "rollback available" was true of the code *and* the schema. That is unusual; most releases have at least one file that is not.

## 7. THE OLDEST GAPS, EACH RE-TESTED RATHER THAN RE-COPIED

- **The `0.51.0` System status tiles are still unseen on production — TWENTY-FIRST release.** Nothing in this range touches `src/app/admin/status/`.
- **Nothing behind sign-in checked by a person in `0.58.0`, `0.59.0`, `0.59.1` or `0.59.2`** — four releases stacked. This one adds uploader names on Files and Uploads not yet filed, remembered slip names, the email-body reader on two inboxes, and the tap pages' EN / ไทย button.
- **The two auth-mail Worker secrets are still absent** (`#nodep` step 2). Still deliberately not folded into a release: step 1 would change the one command he has run for twenty-one releases into one that also pushes secrets, unannounced. **His call, with notice** — unchanged, and not a thing to quietly do.
- **Dev reads `EDITED AFTER APPLY` on 8 files** (`0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, `0598`); production and UAT are clean on checksums. `#mdryr` t5 names seven; `0598` is new. **No backlog item was written for the newcomer — that is his to approve.**
- **`advisories.yml` has been red for TWO MONTHS, and it is now read: the last green run was 2026-10-23, about 58 runs ago.** Earlier handovers said "since 2026-12-10/12", which was how far back someone had looked, not when it started.
  - **Cause:** the nightly runs `npm run audit:prod` (fails on *any* high) while CI's PR job runs `npm run audit:register` (fails only on an *unregistered* high). The workflow's comment still claims they run the same command; that stopped being true on **2026-10-28** when #1055 moved the PR job onto the register, and the nightly was never moved across.
  - **Nothing new is in it:** the whole red is `GHSA-5j98-mcp5-4vw2` (`glob`, high, registered, assessed unreachable) plus three moderates npm groups beneath it. The advisory does apply to a real copy — `@node-minify/core` pulls glob **10.3.3**, inside `>=10.2.0 <10.5.0` — so the register is not covering a phantom.
  - **READ A SEVERITY FROM THE JSON, NEVER FROM THE GROUPED HEADING.** `npm audit`'s text output prints one `Severity: high` line for the **package** and lists every advisory under it. This release manager first reported "four high glob advisories" from that heading and was wrong; the JSON gives each advisory its own severity, and `audit-register.mjs` reads the JSON.
  - **What it costs:** the nightly now fires identically whether or not anything new appeared, so a new high advisory is indistinguishable from the standing red — the `test-plan` failure mode in `CLAUDE.md`, on the one notification that reaches a human with no PR. **Not changed here:** `CLAUDE.md` forbids editing `advisories.yml` to make a red go away, so pointing it at `audit:register` needs Lutan's yes and a decision file. The three options, none taken: move the nightly onto `audit:register`; add an `overrides` entry past the advisory as `0.28.x` did for `sharp`; or accept the noise.

## 8. WHAT IS STILL SETTLED — DO NOT RE-DERIVE IT

- `test-plan` is **advisory, permanently**; `audit` showing `skipped` on a PR with no `package.json` change **is not a pass**; every PR merges on green **on your own head commit, read with `--json headSha`**; a red check is never merged past.
- **The `cooperjaidee.org` purge needs no hand step** — `0.59.2` is the fourth consecutive exit 0, and it also purged `tg.cooperjaidee.org`.
- **`check-deployed-hosts.mjs` reporting production sign-ups as OFF and exiting 0 is CORRECT**, and the runbook's prose is what is wrong: the script fails when they are *allowed*. **Third consecutive release to record it.** Fix the prose or stop recording it; do not "fix" the script.
- **The post-build `checkout still the one cleared` line is absent from the TEST deploy on purpose** — test is the unguarded environment, as `check-release-guards.mjs` says in as many words. It is present on UAT and production. **That is not a missing step**, and this edition records it because the release manager went looking.
- **`main` holding still through a whole release is the cheap outcome, not evidence of anything.** Seventh release running. Read it (`git status -sb` before the production `--plan`, plus each build's own re-check line); do not inherit this line either.
