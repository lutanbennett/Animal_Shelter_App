# Release procedure

What a release *is*, in order, and who runs each step. `docs/release-smoke-test.md`
is the per-release checklist of what to **verify**; this is the runbook for what to
**do**, and it exists because `0.15.0` (2026-10-02) took far longer than `0.14.0`
had, almost entirely through avoidable mechanical faults rather than anything
about the software. Each of those is written down here as a trap, because every
one of them will recur otherwise.

**The standing rule, above all the steps: do not hand Lutan a command you have
not confirmed runs in his shell.** Two commands handed over during `0.15.0`
could not work — one blocked by PowerShell's execution policy, one by `sudo`
having no terminal. Each cost a round trip and the release stalled while the
session waited on something that was never going to succeed. Prefer doing the
step yourself where you are permitted to; when you must hand it over, give the
exact form, in the shell he actually uses.

**`0.20.0` added a third, and it is the cheapest of the three to avoid:** a
two-step handover was written as `gh pr merge 414 --merge && gh pr merge 415
--merge`, and `&&` is not a statement separator in Windows PowerShell 5.1. It
died with `The token '&&' is not a valid statement separator in this version`
before running *either* command. The same mistake went out a second time in the
same message, on `apply-migrations` and `deploy.mjs`. See the trap below.

---

## Who does what

**Lutan has exactly one job in a release** (his instruction, 2026-10-02):

```bash
node scripts/deploy.mjs --env production
```

Everything else is Claude's: the cut, the PR, CI, the merge, the production
migrations, the test and UAT Worker deploys, **all three Pi builds and their
service restarts**, the verification and the record.

**There are THREE environments to ship, not two.** UAT went live at
`uat.lannacare.org` on 2026-11-08 and Lutan said the same day that it *"is now part
of the standard release process"*. It is the customer's acceptance-test site: its
own Supabase project (`fsjagxmxjosauwmxwype`, on a second Supabase account), its own
Drive copy, its own Pi service, **and a copy of production's real people in its
database** — which is why it never mails and why its deploy is not a thing to
improvise. Everything below that says "test and production" now says UAT too, and
each step names it.

If a step appears to need him for anything else, that is a **fault to fix, not a
handover**. In `0.15.0` the test clone had been left root-owned, which made a
password-prompting `sudo` look like a thing to pass over; the right response was
to recognise it as damage and fix it, not to add it to his list. The two genuine
exceptions, both of which should be rare enough to be remarkable:

- a `sudo` password on the Pi, which only an already-broken clone should need
- anything behind a sign-in on `lannacareforanimals.org`, since Claude has no account there

| Step | Who |
|---|---|
| Cut PR, gates, CI, **merge** | Claude — **merged as soon as CI is green, without asking** (2026-10-13) |
| Production migrations | Claude — `apply-migrations.mjs --env production` from the **main checkout**, under a user-settings allow rule added 2026-10-13 |
| **UAT migrations** | Claude — `apply-migrations.mjs --env uat` from the **main checkout**. The token was never short of a permission (see *What UAT needed once*, item 1); Lutan applied UAT's migrations with it on 2026-11-08, and no Claude session has run the apply itself yet, so the first one says whether a permission prompt stops it |
| **Worker production deploy** | **Lutan** — the one handover |
| Worker test deploy | Claude |
| **Worker UAT deploy** | Claude — `--no-mail` is no longer needed to stop the mail, but say it anyway |
| Pi production build + restart | Claude — SSH works and `systemctl restart lanna-care` is passwordless |
| Pi test build + restart | Claude — same |
| **Pi UAT build + restart** | Claude — the Pi's sudo rule covers `lanna-care-uat` since 2026-11-09, so the deploy restarts it itself (*What UAT needed once*, item 2) |
| Verification, release record | Claude — **and the record PR is merged by Claude too, without asking** |

### What UAT needed once, and all three are now done

**DONE 2026-11-09. Nothing here is outstanding, and a UAT release has no manual last
mile.** All three are kept below rather than deleted, each marked superseded in place,
because release records, decision files and test plans written before that date
describe them as open — and because what each turned out to be is worth knowing.
**Two of the three were never what they looked like:** item 1 was not a missing
permission at all, and item 2 was damage to fix rather than a job to hand over.

1. ~~**UAT's Supabase access token cannot read its own database.**~~ **SUPERSEDED
   2026-11-08: it can. The `database_read` refusal was the wrong account's token:** the shell's `SUPABASE_ACCESS_TOKEN` (the OTHER Supabase account's) used to beat UAT's own, and since 2026-11-08 `scripts/lib/env.mjs` makes the environment file's token win (`ACCOUNT_KEYS`; `docs/decisions/2026-11-08-uat-go-live-findings.md`).
   Measured the same day: `apply-migrations.mjs --status --env uat` refuses with the shell's token and
   reads `339 applied, 2 pending` with UAT's; Lutan had applied UAT's migrations with it earlier that
   day. Nothing to do in any dashboard.
2. ~~**The Pi's passwordless sudo does not cover `lanna-care-uat`.**~~ **SUPERSEDED
   2026-11-09: it does.** Lutan added UAT's two commands to that file, and `sudo -n -l`
   now lists all six — `restart` and `is-active --quiet` for all three services —
   with `sudo -n systemctl is-active --quiet lanna-care-uat` answering with no prompt
   and the file still `0440 root:root`. A UAT Pi deploy reaches its own restart. *The
   problem as it was:*
   `/etc/sudoers.d/lanna-care-restart` names `lanna-care` and `lanna-care-test` only
   (read 2026-11-08: `sudo -n systemctl is-active --quiet lanna-care-uat` answers
   *a password is required*), and `deploy-pi.sh --env uat` ends in
   `sudo systemctl restart lanna-care-uat`. So the UAT Pi build stops at its last step
   for a password. This is the `sudo`-password exception above, and per that paragraph
   it is **damage to fix, not a handover to add**: two lines in that file.
3. ~~**`.env.deploy.uat` has no `CLOUDFLARE_PURGE_TOKEN`.**~~ **SUPERSEDED 2026-11-09:
   it has one, and deliberately not production's.** Production's purge token can reach
   both zones, so copying it across would have worked and would have put a key that can
   wipe production's cache into UAT's file; the token Lutan created is scoped to **Cache
   Purge on the `lannacare.org` zone alone**, verified by asking Cloudflare which zones
   it can reach. `purge-cache.mjs --env uat` then purged and proved it with a `CF MISS`
   re-fetch. *The problem as it was:* UAT's edge cache had
   never been purged. `CLOUDFLARE_ZONE_ID` is already there and is the right zone
   (`lannacare.org` serves both `test.` and `uat.`); the token is the only missing
   value, and `purge-cache.mjs --env uat` names exactly what to create.

**Two touches, and count them.** A release should cost Lutan exactly two
interventions: **major versus minor**, and the production Worker deploy. `0.28.0`
cost him five — those two plus both PR merges and the migration apply — and he
raised it. **If a release asks him for a third, record it in the release record
as an avoidable cost**, with what caused it, the same as any other defect.

**The record PR is not a gate.** By the time it exists the release is deployed
and verified. Merge it and tell him; never say "ready to merge when you say"
about it, which invents a blocker out of bookkeeping.

**Do not idle.** The Pi production build does not depend on the Worker deploy —
start it as soon as the cut is merged and let the two run in parallel. `0.15.0`
sat waiting on a handover that did not need to be sequential.

**But never run two WORKER deploys at once, and this is exactly what "do not
idle" does not license. There are now THREE of them** — `--env test`, `--env
production` and `--env uat` — and every one runs `next build` in the **main
checkout**, so starting one while another is building kills the second in seconds:

```
⨯ Another next build process is already running.
deploy: `npm run opennext:build` exited with 1
```

On `0.40.3` the release manager started the test deploy and handed Lutan the
production command in the same message. His died, the Worker fallback sat a
release behind for forty minutes, and **it cost him two extra touches on a
release whose target is two** — the retry, and a second message after the retry
had not happened. Users were never affected, because the Pi serves the app and
was already on the new release; that is precisely why nobody noticed quickly.

This document already warns *"Two builds in one worktree collide"* under Traps.
That was written about `gates.mjs`, and the deploys are the same hazard in a
place nobody thought to look. **So: the Worker deploys are strictly
sequential.** Deploy test, see it finish; **deploy UAT, see it finish; then hand the production
command over and run nothing else in this checkout until it lands.**
Adding UAT made the queue three long, so the discipline matters more, not less:
**his is the one that must not be killed**, which is why **his goes at the back** — then nothing
of ours can start under it, however long he takes to run it. (**Reversed 2026-11-16 on `0.47.1`**;
until then UAT went last and this paragraph said so. §6 *Deploy* has the reasoning and the two
releases behind it.)
**What parallelises with a WORKER deploy is a Pi build**, which runs on the Pi and touches nothing in
the main checkout — one Pi build alongside one Worker deploy is the shape to use. **The three Pi
builds do NOT parallelise with each other**: the Pi has 4 GiB and the OOM killer takes one. See
*The Pi* below, corrected on `0.44.2`.

**And confirm a deploy from the Worker, never from "it finished".** A failed
deploy also finishes. `0.40.3` was told "it looks like it has deployed" when it
had not: the log's mtime was 40 minutes stale and byte-identical to the failed
run, `/api/releases/current` still answered the old version, and the terminal
showed the old stack trace above an idle prompt. Any one of those three settles
it in seconds — `wrangler deployments list --env production` is the definitive
one, and its `Version(s)` must match the deploy log's `Current Version ID`.

---

## Tell him where it is up to, at least every 15 minutes

**Lutan, 2026-12-18, during `0.58.0`:** *"during a release you should provide me a status at
least every 15 minutes of where the release is up to. I waited 2 hours not knowing if this was
progressing with no updates from you."* He had already asked once in the same release — *"Is it
progressing? You haven't given any progress updates in an hour"* — and **the honest answer was
that the release had been finished and waiting on his one step for about an hour.**

**Why it matters more than it sounds: from his side a working session and a dead one look
identical.** The gates run here, the builds run on this PC and on the Pi, the deploys print to
Claude's terminal and not to his. He has no progress to watch. So silence is indistinguishable
from a crashed session, and he cannot tell whether to wait or to intervene.

- **A line every 15 minutes, through the whole release.** Two sentences: what is running, what
  has finished, what is next. Not a report — the record is for that.
- **Send one before starting any long step and again when it lands.** A ten-minute Worker build
  or a four-minute `npm ci` is not an excuse for a ten-minute gap; it is the reason for the line.
- **A closing question is NOT a status update.** It sits at the end of a long message he has
  already read, and nothing in it tells him anything moved afterwards.
- **Above all while waiting on HIM.** If the release is stopped on the production Worker deploy,
  say so again rather than assuming the earlier handover still stands, and re-state the command
  at the moment he should run it (`CLAUDE.md`, *Never show commands early*).
- **Say plainly when it is finished.** The worst case on `0.58.0` was an hour of silence over
  work that was already done.

**This is not the paperwork budget below.** That one is about how long the release takes; this
one is about whether he can see it. A release can hit its time target and still cost him two
hours of not knowing — which is what happened.

---
## A release cuts what the build gave it

**Lutan, 2026-11-01, after `0.41.1` took about an hour and a half against a ~40-minute target:**
*"Do not add scope that was not provided through a build. If something is missing call it out but
don't just add it into your scope."* And, naming the cause himself: *"root cause: You did work that
you weren't supposed to."*

**The rule, in one line: a release ships the commits that are already on `main`. It does not write
any.**

What happened, because the shape of it is what recurs rather than the particular package. `0.41.0`'s
handover said *"the next release owes its removal"* of a dependency Lutan had ruled out. The `0.41.1`
release manager read that as an instruction to itself, built the removal as its own PR **before the
cut** — a worktree `npm ci`, four gates, a twelve-minute CI run and a merge — and put about 32 minutes
in front of a release that was otherwise ready to cut. **The work was correct and the release was the
wrong place for it.** He asked four times why it was taking so long.

**What to do instead, and it is two lines of your report, not a stream:**

- Name the missing or owed work, say plainly that it is **not** in this release, and leave it. The
  planner schedules it as a stream; that is what the planner is for.
- If it genuinely blocks the release — a migration the deploy guard will refuse, a broken gate — then
  it is not out-of-scope work, it is the release stopping, and you say so and stop rather than
  quietly fixing it.

**Two things to expect downstream when a release does run long, and NOT to write up as faults of their
own:** `main` moves under the deploy (read what is deploying, as the trap below says, and do nothing
if the code-identity diff is empty), and `--drift test` starts reporting other streams' migrations as
they finish. Both were recorded as findings on `0.41.1` and both were symptoms. A release that cuts
promptly has neither.

**For whoever writes the handover:** a sentence saying the next release *owes* something will be read
as an instruction to the next release manager, because that is who reads it. Write it as *"owed, and
not in the release — for the planner"*, or do not write it in this file at all.

---
## The paperwork has a time budget too

Lutan, 2026-10-20, after `0.38.0`: *"we started the release hours ago and it was
released at least an hour ago but all the paperwork seems to be taking a huge
amount of time to complete which is causing these conflicts."* He was right, and
the conflicts were a direct consequence: that release's record PR was blocked
twice by a check it could not affect, because a documents PR took long enough for
three feature streams to move `main` underneath it.
`docs/decisions/2026-10-20-release-paperwork-speedup.md` has the measurements.

**The release is finished when it is deployed and verified. Everything after that
is bookkeeping, and bookkeeping is allowed to be short.** Five rules, all agreed
2026-10-20:

1. **A documents-only PR skips the heavy CI jobs.** `scripts/check-docs-only.mjs` decides, and `ci.yml` gates everything except `test-plan` on it. Nothing to do — but **do not "fix" a documents PR by touching code to make a check run**, and if you find yourself waiting on `check` or `public-views` for a diff of markdown, something has gone wrong with the gate rather than with the PR.
2. **One worktree and one PR per release.** The cut gets a worktree; **the record and the handover go in that same worktree after the cut's PR merges**, not a second one. A fresh worktree costs a four-minute `npm ci` to hold two markdown files. If the cut's worktree is already gone, reuse any free leftover before making a new one.
3. **The record and the handover are one PR.** They are written at the same moment, from the same facts, by the same person. `0.37.2` used two PRs (#760, #761) and paid two CI cycles for it. **Check it with `node scripts/check-release-handover.mjs` before you open the PR** (advisory; it prints STALE when the handover does not name the newest record; `/plan-day` runs it too).
4. **The handover is a DELTA, and it has a ceiling.** It says what changed since the last edition, what is open, and where things stand — nothing else. **Aim for about 100 lines and treat 150 as the limit.** Anything durable gets **promoted into this file once** rather than recopied every release, and anything the record already says is cited, not repeated. `0.38.0`'s first draft ran to 300 lines, most of it re-deriving this runbook; roughly 45 minutes of the hour after deployment went on writing documents that largely restated each other.
5. **Draft the record while the deploys run.** There are ~25 minutes of unavoidable waiting in every release — two Worker deploys at nine or ten minutes and two Pi builds at five. The record's header, what-shipped, why-major and before-the-deploy sections are all knowable before the first deploy finishes. Write them then, and fill in results afterwards. Do not poll a log you are already being notified about.

**What none of this touches:** the test plans, the mechanical cut verification, the
smoke test, and the two signatures. Those are the checks, and on `0.38.0` they
each caught something real — a release note that would otherwise have shipped
invisibly, and a public-view narrowing that had to be read in code to be known
safe. **Shorten the prose, never the checking.**

**And when the paperwork is overtaken, say so in it.** Twice on `0.38.0` an item
the record called open was closed by another stream before the record merged, and
one inference written into the handover ("the byte gap grew, so it is less likely
a rounding artefact") was simply wrong — two data points turned into a trend.
A record that corrects itself is worth more than one that reads as though nothing
moved.

---

## Two standing facts, promoted here so they stop being recopied

Both appeared in every handover edition for several releases, which is the signal
that they belong in the runbook instead (paperwork rule 4).

- **A release mail is one email per recipient class that has BOTH a note it may see AND a person to send it to** (`src/lib/release-mail-routing.ts`; only a major release mails). The classes are the product administrators (`platform: true` notes only) and each shelter's admins (every other note, under that shelter's name), so **the count is not fixed and grows as shelters are added**: do not quote a number from an earlier release. When the major-versus-minor call comes up, **tell him how many emails this one would send and to which classes**, write that prediction into the release record before the deploy, and check it against the deploy's own `release mail for … sent N, skipped M` lines. `0.57.0` predicted three and delivered three (`docs/releases/2026-12-13-0-57-0.md`); its Lanna class also skipped one address with `E_RECIPIENT_NOT_ALLOWED`, so a skip is read, not assumed away.
- **`test-plan` is ADVISORY, permanently** (Lutan, 2026-10-20: *"we will NOT make this mandatory it stays as advisory"*). Do not raise it, and do not list it as a decision he owes. **If you find branch protection requiring it, say so rather than assuming it was intended** — as of 2026-10-23, `main` has no branch protection at all.

## 0. Read the last release's record AND the handover first

**Before anything else, read `docs/releases/<most recent>.md` end to end.** It is
the only place that says how the last one actually went: who ran which step, what
broke, and what was left open. `0.15.0` went wrong mainly because this was not
done — `0.14.0`'s record states plainly that Claude built the Pi over SSH, and
its test plan records the major-versus-minor call as "confirmed in chat by
Lutan". Both were sitting in the repo, unread, while this session guessed at
both and got both wrong. A session that starts cold on `main` has none of the
previous release's context except that file.

**AND READ `docs/release-handover.md`, WHICH THIS STEP USED TO LEAVE OUT.** The record says what
happened; the handover is the one document whose whole purpose is to carry work FORWARD, so it is
where an owed note or an unfinished decision is waiting for you. `0.54.1` read it only after the cut
had merged and three builds were running off it, and a release note owed since `0.53.1` therefore
could not be written into the cut — see `#dfnrg` and that release's record. **Both files, before
anything else.**

## 1. Before anything

In `C:\Development\Animal_Shelter_App` (the main checkout, always on `main`):

```bash
git checkout main && git pull
```

Fold in the backlog branch if it has anything (`git log --oneline main..backlog`),
then push, then fast-forward `backlog` to `main`.

**Then read what is live on all three, before deciding anything.** Two commands,
and they have paid on five consecutive releases:

```bash
git log --oneline -1
node scripts/apply-migrations.mjs --env production --status
```

and, since UAT joined the standard process, what UAT is actually serving — it is
deployed last, so it is the one most likely to be a release behind:

```bash
curl -s https://uat.lannacare.org/api/version
node scripts/assert-schema.mjs --env uat
```

`node scripts/apply-migrations.mjs --status --env uat` works too (the old `database_read` refusal was
the shell's token from the other account; see *What UAT needed once*). And note the version it answers is **not** proof of the
commit: UAT can be serving the right version number from a later `main` than the
release, because `deploy-pi.sh` ships `origin/main`. Read the SHA in the same
answer.

**Then `npm ci` in the main checkout, before any deploy.** Added after `0.28.0`,
where it was nearly missed. That checkout had `next@16.3.5` installed while
`package.json`, the lockfile and both Pi builds had **16.3.8** — a dependency
bump had merged and `npm ci` had never been re-run there, so the first test
Worker build was made from something the lockfile does not describe.

**Every guard passed.** `deploy.mjs` verifies the commit, the project ref and the
env vars, and says nothing about `node_modules`; the release SHA was correct on
all four builds, so the usual claim that all four came from the release SHA would
have been true and materially false, with the Worker fallback running a different
Next from the Pi that serves everyone. The Pi clones run `npm ci` inside
`deploy-pi.sh`, which is exactly why they were right and the laptop was wrong —
that asymmetry is the tell, and it recurs every time a dependency bump merges
between releases.

It was caught by reading the build banner, which is the only place it is visible.
So: run `npm ci` here, and **read the `Next.js version :` line on the first Worker
build against `package.json`** anyway.

## 2. Work out what is in the release

The previous release's **deployed SHA** is in its `docs/releases/<date>-<version>.md` header, and the
script reads it from there when you give it none:

```bash
node scripts/release-prs.mjs
```

Its first line names the record, version and SHA it chose (`Range start: …`). **Check that version is
the previous release, not the one you are cutting:** once this release's own record exists, the newest
record is this release, so pass the previous SHA explicitly (`node scripts/release-prs.mjs <sha> HEAD`).
No record or no `**Commit**` line is exit 2, never a guessed range
(`docs/decisions/2026-11-27-release-prs-default-sha.md`).

It must **exit 0**. Non-zero names a migration or test plan belonging to no PR in
the list, which means a PR is missing — find it on GitHub and add it by hand.

A gap in the PR numbers is not automatically a problem: in `0.15.0` the list ran
#300, #301, #303–#305 and `#302` *was* the previous release's own deployed SHA.
Check with `git merge-base --is-ancestor <sha> <previous deployed SHA>` rather
than reasoning about the numbering.

## 3. Read every test plan in the release

Open each `docs/test-plans/<feature>.md` and read its **Sign-off** section.

- `Manual verification by: n/a: <reason>` — nothing to look at, fine.
- `Manual verification by: <name>  Date:` — someone looked, fine.
- `Manual verification by: pending: …` — **stop and put it to Lutan.** The
  template's rule is "nothing ships on a `pending:` — the release manager's
  pre-deploy pass is what holds that line, not CI". It is his call, not a thing
  to absorb silently, and whichever way he decides it goes in the release record:
  a closed item, or a stated gap. `0.15.0` shipped with three plans unsigned and
  eleven outstanding items, on his explicit decision.

Never copy another plan's outstanding items into the cut plan's own
**Left for manual verification** table — they belong to their plans and their
signatures, and copying them gives them a second home that nothing closes.

### Check the Cloudflare tokens have not lapsed (every release, before any deploy)

In the main checkout: `node scripts/check-credential-expiry.mjs`. It asks Cloudflare, with each token in every
`.env.deploy.*` file, whether it still works and when it expires, and prints names and dates only. **Exit 1** means a
token is dead or lapses within 14 days: replace it before deploying. A `soon` line (within 42 days) is a note for
the release record. The app-held tokens are also on Settings → System status; the deploy-side ones are only seen
here (`docs/decisions/2026-11-29-credential-expiry-warning.md`).

### Audit the production dependencies (every release, before any deploy)

The PR `audit` job runs only on a PR that changes `package.json` or `package-lock.json`
(Lutan, 2026-10-25; `docs/decisions/2026-10-25-audit-on-releases-not-every-pr.md`), so this
is the step where the advisory check is made by someone who will act on it. A new advisory
about a package that merged weeks ago is caught by the daily `advisories.yml` run within a
day and, at the latest, here.

On the release SHA (the main checkout, after the `npm ci` in step 1):

```bash
npm run audit:prod
```

- **Nothing high or critical** — fine; write "audit: clean" in the release record.
- **A high or critical** — either it already has a decision file saying why it is not
  reachable in this app (`docs/decisions/`; name it in the record), or **stop the release**
  and fix it, then audit again. Do not carry on to the cut on the grounds that the PR check
  is `continue-on-error`: that flag stops a *PR* being blocked, and this is not a PR.
- **Inconclusive** (the registry timed out, no advisory printed) — run it once more; if it
  is still silent, say "audit inconclusive" in the record rather than "clean".
- Never `npm audit fix --force`: it can move a dependency backwards across a major
  version (it offered to drag the Cloudflare chain back to `wrangler@4.15.2` on 2026-10-07).

Record the result under "Before the deploy" in the release record.

### Prove every deployed host has a shelter_hosts row (every release, before any deploy)

A host that is deployed but missing from its own environment's `shelter_hosts` sends no shelter, so every sign-in there
is refused (#hostx, 2026-11-20, the test site). Each environment has its own database, so each is read separately.
From the main checkout, bare:

```bash
node scripts/check-deployed-hosts.mjs --env production
node scripts/check-deployed-hosts.mjs --env uat
node scripts/check-deployed-hosts.mjs
```

The last is dev, the database the test site serves. Exit 0 means every address the environment answers on (`APP_HOST`, `PUBLIC_HOST`, `PLATFORM_HOST` and the `www.` form of each) has a row. **Any FAIL stops the release.** The production run also fails if new sign-ups are switched off, because no new person could then sign in (#nwsgn). Not in CI: it needs a database credential per environment
(docs/decisions/2026-11-20-deployed-hosts-check-runs-at-release.md).

The same run also reads that environment's Supabase sign-in redirect allow-list (`GET /v1/projects/<ref>/config/auth`, `uri_allow_list`) and fails when an address has no `/auth/callback` entry, printing `site_url`, where Supabase silently sends an unlisted sign-in (#aucbk, docs/decisions/2026-11-20-callback-allowlist-check.md). It changes nothing: a person adds the missing entry.

### Name the step that applies each changed `wrangler.jsonc` var (every release, before any deploy)

A var in `wrangler.jsonc` is not only the Worker's. Every one `scripts/lib/runtime-config.mjs` lists as
`where: "pi"` with `source: "wrangler"` (`PUBLIC_SITE`, `APP_HOST`, `PUBLIC_HOST`, `PLATFORM_HOST`,
`PLATFORM_SEARCH` on 2026-11-26) is copied into the Pi at the **Pi build**, and the Pi serves every page, so the
change goes live at the **Pi build, before the Worker deploy**. `0.49.2` lifted the website floor that way and put
the real public site on the internet while the procedure guarded Lutan's Worker deploy (#flrwh). From the release
checkout, bare, with the previous release's deployed SHA from section 2:

```bash
node scripts/check-wrangler-var-steps.mjs --base <previous release's deployed SHA>
```

It lists every changed var and the step that applies it. **Any guard on a change it names as applied at the Pi
build — a read-back, a confirmation, Lutan's yes — is done before the FIRST Pi build of this release, not before
the Worker deploy.** For `PUBLIC_SITE` that guard is: the shelter's own `public_site` value set and read back
on a reloaded console screen (`docs/decisions/2026-11-25-website-lock-truth.md`, steps 1 and 2) **before any
production Pi build starts**. It names steps and exits 0; exit 1 means it could not read a file, and the release
waits until it can.

### Prove the dev-only step-up is absent (every release, before any deploy)

`dev-signin --aal2` (#dvaal) can raise a scripted dev login to aal2. It cannot run anywhere but dev, and this is the
step that proves it rather than trusting it. From the main checkout, bare:

```bash
node scripts/check-dev-aal2-absent.mjs --env production
node scripts/check-dev-aal2-absent.mjs --env uat
```

Each prints the static proofs (the helper is imported by `dev-signin.mjs` alone, nothing under `src/` or `worker/` mentions
it, 0411's aal2 policies are untouched) and then reads that project: **no `dev-signin-*@example.invalid` login exists**.
Exit 0 is "absent". **Any FAIL stops the release.** It sits here and not in `check-production.mjs` because that file
is keyed to data checks, and this one also has to read the repository at the SHA being deployed.

## 4. Cut the release

Its own small PR, from its own worktree — never in the main checkout:

```bash
node scripts/worktree.mjs new cut-release-0-15-0
```

**SINCE 2027-01-02 (stream-flow) THE NOTES ARE IN TWO PLACES, AND THE SCRIPT COLLECTS BOTH.** A stream now adds
its notes as its own file, `src/lib/release-notes/<slug>.json` (format in that folder's README), instead of a line in
`unreleased`; older PRs used the array, and it still works. `cut-release.mjs` puts the `unreleased` lines first, then
every file's notes in file-name order, into the new entry, and **deletes the files** (commit the deletions with the
cut). `--verify` compares against `origin/main`'s array **plus its files**; with a hand-built `--base` file, the files
still come from `origin/main`. Read the notes you are about to publish in both places, not just the array: while
files wait, `unreleased` may be empty with notes pending, and production deploy refuses either.

In that worktree: move everything in `unreleased` into a new entry at the top of
`releases` (version, today's date, a title, `major`), empty `unreleased`, and set
`package.json`'s `version` to match. A major bump moves the middle number and
**mails every admin**; anything else moves the last.

**Ask Lutan whether it is major or minor, before cutting.** It is his call, not
a judgement to make and mention — it decides whether every admin gets an email,
and once the production deploy has run it cannot be taken back. `0.14.0`'s plan
records the decision as "confirmed in chat by Lutan"; `0.15.0` did not ask, and
he raised it. Ask it together with anything else the cut needs from him (a note's
wording, a role tag), in one round rather than three.

**Ask about the EMAIL, never about "major or minor".** Promoted here after `0.40.1`,
where the ambiguity nearly sent the wrong release. The two words mean different
things to the two sides of the conversation:

- In Lutan's usage, **"minor" is the middle-number bump** — `0.39.5 → 0.40.0` — and that release **mailed**.
- In this repo, the `major` boolean means **"worth an email"**, not semver major, and `0.40.0 → 0.40.1` is the last-number bump that mails **nobody**.

So "minor" fits both `0.41.0` *with* mail and `0.40.1` *without* it, and a session
offering the words as options will get an answer it cannot interpret. `0.40.0`'s cut
plan named this trap in writing, and **it still nearly bit the very next release**,
because the fault is in the question rather than in the data — which is why naming it
in a handover was not enough and it lives here now.

**Put it to him with the words removed:** *should this release email you?*, naming what
the email would contain and that it cannot be unsent once the production deploy runs.
Then derive the version and the `major` flag from his answer, and assert both in the cut
(the absence-plus-presence pair below). On `0.40.1` that second question took one round
trip and settled it.

**Do the cut and the check with `scripts/cut-release.mjs`, not a throwaway script.**
`node scripts/cut-release.mjs <version> <date> <major|minor> --title "…"` does the cut
(either line ending; refuses before writing if `unreleased` is empty **and** there are no files in
`src/lib/release-notes/`, if a file there is malformed, or if an anchor is missing), then the same line with `--verify` runs the assertions below against
`origin/main` and exits non-zero on any failure. Note: `major` there means *worth an
email*. It is the mechanical form of the paragraph that follows; read that paragraph
to know what is being asserted.

**Verify the cut mechanically — do not read it over.** A cut's one real failure
mode is losing or altering a note, and that is invisible to every gate. Compare
the new entry against `origin/main:src/lib/releases.ts` note by note and assert:
every note carried across unchanged, nothing lost, nothing invented,
`majorReleasesSince("<previous version>")` returns exactly the new version,
`package.json` equals the newest entry, the file order still matches
`compareVersions`, and the notes render with no `[object Object]` or `undefined`.

**WHEN THE CUT PUBLISHES AN OWED NOTE, `--verify` NEEDS AN EXPLICIT BASE — AND TWO RELEASES RUNNING
HAVE WORKED THAT OUT FROM SCRATCH.** `--verify` compares with `origin/main:src/lib/releases.ts`, and
that **stops being the pre-cut state the moment the cut adds a note** — which the deferred-note step
above tells you to do whenever a release closes a held-back note's step. Two assertions then fail on a
count that is correct: `[6 vs 5]` on `0.44.3`, `[10 vs 9]` on `0.45.0`. **Do not read that as a bad
cut, and never "fix" it by dropping the note.** Build the base yourself — `origin/main`'s `unreleased`
plus exactly the note you added — and pass it:

```bash
MSYS_NO_PATHCONV=1 git show origin/main:src/lib/releases.ts > "$TMPDIR/base-releases.ts"
# insert the one added note into that file's `unreleased` array, then:
node scripts/cut-release.mjs <version> <date> <major|minor> --verify --base "$TMPDIR/base-releases.ts"
```

All 17 then pass, and *every note carried across character-identical* still means something — which is
the whole point. A base of `origin/main` **plus your own note** is the only base against which the
carried notes and the added one are both asserted rather than waved through. Record which base you
built and why.

Then `node scripts/gates.mjs` (must end `typecheck=0 lint=0 test=0 build=0`),
`node scripts/check-release-guards.mjs`, a filled-in
`docs/test-plans/cut-release-<version>.md`, `gh pr create`, CI green, merge.

**There are four gates, not three.** A `test` gate runs between `lint` and
`build`, and the closing line is `typecheck=0 lint=0 test=0 build=0`. Several
documents in this repository — this one included, until 2026-10-23 — describe it
as "typecheck, lint, build", which is three of four and invites a release manager
to paste a closing line they did not actually read. Read all four numbers.

**Before the cut, ask whether any plan in the range stopped being written** (#tpres, 2026-12-19): `node scripts/check-test-plan.mjs --base <previous cut> --finished --except docs/test-plans/cut-release-<version>.md`. CI never passes `--finished`, so a plan in progress still passes there; this asks the same question once the work is over, and exits 1 on a plan still holding the template's `Result:` placeholder or an unsigned line. Fix it, or write a line saying why it was never completed. Do not make CI fail on it.

**Validate the cut plan with `node scripts/check-test-plan.mjs --base origin/main`,
the way CI runs it, and know the two things it catches every time:**

- **A cut PR cannot tick the release-notes line.** The checker holds that line to
  the diff and a tick requires `unreleased` to have *gained* a line — while a
  cut's entire purpose is to **empty** it. The honest state on every cut plan is
  `n/a: <why>`, and a tick there is a claim the diff contradicts. This is not a
  quirk to work around; it recurs on every release, and it has now cost two of
  them a correction.
- **A reason must follow `n/a:` immediately.** `n/a: there is no band here` passes;
  `n/a as a banding change, because …` reads fine to a person and fails.

**An empty `unreleased` is not proof that nothing user-visible shipped.** Promoted
here from `0.39.5`'s handover, because that release existed *entirely* to publish a
note that had been deliberately withheld. `unreleased` was `[]` at the cut, which
normally means nothing a user would notice — and there it would have been false:
#882 changed the first screen every signed-in person lands on. #882 wrote its
release-notes line as `n/a` **correctly**, citing
`docs/decisions/2026-10-11-release-note-truth-rule.md`: no note may promise users a
change works while a manual step is still open, and `0251`, which seeded the
replacement cards, was not yet on production. That rule says the note goes in the PR
that **closes** the step — so the cut PR published it, and the migration went on
before the deploy, so the note was true the moment it became visible.

**Do not conclude "nothing visible" from `unreleased`, empty or not.** This check used to run
only when `unreleased` was empty, so at `0.40.10` — two notes in, a third missing — it never ran,
and `0275`, `0276` and `0279` each lost a note that way. It is now a script that runs on every
cut: `node scripts/check-deferred-notes.mjs` lists each PR in the range whose plan wrote `n/a` on
its release-notes line, and `cut-release.mjs` runs it first and **refuses to write** while a
candidate (a reason pointing at a step still to happen) has no answer. For each one decide whether
this release closes its step; if so add the note to `unreleased` first. Then pass
`--deferred-reviewed "<one line per PR>"`. The note still goes in the PR that closes the step
(`docs/decisions/2026-10-11-release-note-truth-rule.md`); the script never asks for one early.
It does not tell you the step closed, only that nobody may skip the question
(`docs/decisions/2026-10-28-release-note-guard.md`). An empty
note list otherwise looks exactly like a release in which nothing visible shipped,
which is the failure `docs/decisions.md` records on 2026-09-24. **Expect this shape
again while the security rebuild runs**, since it lands schema and code in separate
PRs by design.

**It also carries unanswered ones from earlier releases** (`#dfnrg`): answer each by writing its note and ticking its
plan, or in `docs/deferred-notes-settled.json` (`settled`, or `waiting` while the step is open).

**Know how it over-lists before you start, and budget one lookup per candidate.**
Promoted here 2026-11-08, after `0.43.4`, `0.43.5` and `0.43.6` each recorded it as
a defect and carried it in a handover rather than fixing it at source. Two quirks,
both still present:

- **It ignores the commit range you pass it.** Given `<prev deployed sha> HEAD` on
  `0.43.6` it re-read **58** plans from an older cut point, against that release's
  **32** PRs.
- **It prints the test-plan template's own guidance text as the "reason"** for a
  plan whose answer it cannot parse — six of thirteen candidates on `0.43.6`, and
  it lists lines that are **ticked** rather than `n/a`.

**This is the right way round and must not be "fixed" by narrowing it:**
under-listing is the fault it exists to prevent, and `0.40.10` lost three notes
that way. So read each candidate's plan yourself, decide whether **this** release
closes its step, and answer every one in `--deferred-reviewed` — the flag is a gate
on writing, not a record, so **the durable answer goes in the cut's test plan and
the release record**, where the next release manager will look.

**If anything in the entry changes after the gates run — even a role tag — re-run
the gates and the comparison.** The tempting assumption is that a data-only edit
cannot break a build.

## 5. Migrations, before any deploy

**FIRST, the release-order guard (it refuses; nothing else here does).** `node scripts/check-release-order.mjs --env production --worker-deployed <commit the Worker was deployed from>`. Some migrations must follow the Worker, not precede it: `0392`'s per-shelter policies blank the public website until the Worker sends `x-shelter-id`; and the other way round, `0426` must be applied BEFORE any Worker that calls `resolve_shelter_site` (`MUST_PRECEDE_WORKER`). The guard prints one line per direction. If a must-follow migration is pending, deploy the Worker (§6) BEFORE the apply, then run this. It also asks the live Worker (`/api/releases/current`) which release it runs and checks that against the named commit; if it cannot reach the Worker it refuses too. If it refuses with "still pending but the Worker ... already calls", apply that migration now, before the Worker serves any more traffic, then re-run. It exits 1 with `REFUSED` otherwise. Run it for each environment you apply to.

```bash
node scripts/apply-migrations.mjs --env production --status
node scripts/apply-migrations.mjs --env production --dry-run
node scripts/apply-migrations.mjs --env production
```

Both deploy paths refuse a commit whose database lacks a migration that is on
`main`, so this is not optional even when nothing in the release reads the new
columns. Re-run `--status` afterwards and read `0 pending` and a clean drift
check before moving on.

**A migration that refuses to run until a human supplies a file is a RELEASE STEP, and the step is yours to schedule BEFORE the apply (#orgcl t10).** Such a migration raises on purpose when its input is missing, so `--dry-run` and the apply both stop on it, on every database that has pending rows of that kind. Example: `0564_clinics_switch_to_suppliers.sql` refuses with `clinic_id_map has no entry for N clinic(s)` until the pairing file (clinic to organisation) had been loaded into `clinic_id_map` by a one-off loader; it stopped release 0.58.0 on both databases. (The table and its loader were removed by 0581, #shrec t4; the example is history, the rule is current.) Before the apply: read each pending migration's header for a line saying it refuses, find the file or script it names, get the file from the person who owns it (it is theirs to supply, not yours to invent), load it on each database in turn (production, test, UAT), and only then run `--status`, `--dry-run` and the apply. A migration like this that lands in a release with no step for its file is a gap in the plan, to be raised when the release is worked out (section 2), not discovered at the apply.

**A migration that tightens a constraint (`NOT NULL`, a new `check`, a foreign key) must reach a database no earlier than the code and SQL that stop writing the rows it forbids.** Read the file for the writers it fixes before applying; `0397_shelter_id_not_null.sql` carries its own writer fixes in the same transaction for exactly this reason, so applying it to production is safe only together with the Worker/Pi code of the release that stamps every service-role insert (Part 7). If the apply and the code deploy are not the same release, apply the migration last.

**THREE databases, not two.** Production and test as always, and now **UAT's own
project**, which the same runner reaches with `--env uat`. Apply to UAT in the same
pass, before UAT's deploy, for the same reason: its code reads the new columns.

**UAT is applied to like the other two:** `node scripts/apply-migrations.mjs --env uat`, every mode.
(Until 2026-11-08 this said every mode died with `database_read`; that was the shell's token from the
other account, fixed in `scripts/lib/env.mjs`. If it ever reappears, the token in use is the wrong one,
not short of a permission.)

**The schema READ, unlike the apply, now works for UAT anyway.**
`appliedMigrations()` falls back from the Management API to the database itself over
PostgREST with the env file's service-role key, and refuses if that URL does not
name the project it was asked about. That is what turned UAT's guard from blind into
real: before 2026-11-08 a UAT deploy printed *could not ask … continuing WITHOUT the
schema check* every time. The assertion now names which route answered — `asked the
database directly` means the token is still the limited one.

**The check that stops a Pi build running ahead of its schema is on THIS machine, not the Pi.**
The Pi has no `SUPABASE_ACCESS_TOKEN` (it is the internet-facing box and must not get one), so
`scripts/pi/guard-release.mjs` checks the release record only and says so. Immediately before
section 7's `ssh … deploy-pi.sh` for uat or production, run:

```bash
node scripts/assert-schema.mjs --env production
node scripts/assert-schema.mjs --env uat
```

It asks the database which migrations it holds and compares them with `origin/main` (`--ref <sha>`
for another commit). **It asserts:** every migration file in that commit is applied. **When it
fails (exit 2) it names each missing migration with the app files its `-- consumer:` header says
read it, and it also fails when it cannot ask** (no token, network, API error), because a guard
that cannot check must not pass. **What to do:** run `node scripts/apply-migrations.mjs --env
production`, read back `0 pending`, then run the assertion again. **Do not start the Pi build
until it prints `holds every migration`.** `scripts/deploy.mjs` (the Worker) runs the same
comparison itself, and warns rather than refuses on a Supabase blip.

**`0292_write_requests.sql` is the one where that refusal is protecting something
you can name, so do not look for a way round it.** The Pi failover wrapper
(`src/lib/action-result.ts`, `worker/origin.mjs`) lets the Worker serve a write
the Pi did not answer, and it is safe to do that ONLY because the database
refuses the second use of a request id. Deploy that code to an environment where
`0292` is not applied and every wrapped save fails outright --- `claim_write_request`
does not exist --- while the Worker is newly willing to replay. The guard already
stops it; this paragraph is here so the refusal reads as a reason rather than an
obstacle. Its one hole is the line above: *could not ask* is a warning, not a
refusal, so read `--status` yourself rather than trusting the deploy to have asked.
See `docs/decisions/2026-10-31-write-request-wrapper.md`, section 6.

The other direction is guarded by a check, not by anyone remembering. Which pages'
writes go through the wrapper is a machine-checked list: the blocking CI job
`wrapped-write-paths` (`scripts/check-wrapped-write-paths.mjs`) fails the build if a
page on `WRAPPED_WRITE_PATHS` carries a write that is not wrapped, the shared header
included (`docs/decisions/2026-11-01-header-writes-wrapped.md`, section 6). So by
the time a release reaches this step that job has been green on every commit in it,
and applying `0292` and deploying opens nothing. There is no separate stop here:
read `--status` and carry on. If that job is red on the release commit, the release
is not ready; that is a stop like any red check. Do not empty `WRAPPED_WRITE_PATHS`
to clear a failure: `scripts/check-worker-origin.mjs` asserts it is non-empty.

**The tenancy catalogue lint, strict, on every database you applied to (before the deploy).** Added 2026-11-14 (`docs/decisions/2026-11-14-tenancy-lint-holes.md`). It is here, in the release, and not in CI, because it reads `pg_catalog` through the Management API, which a per-PR run would hand to every run of a public repo (#1573). A nightly run against dev with a Read-only token was added 2026-11-15 (`docs/decisions/2026-11-15-tenancy-lint-scheduled.md`); this step stays, because it judges the release's own commit. Run it right after the apply, so a new migration is judged against the schema it actually changed:

```bash
node scripts/check-tenancy-catalogue.mjs --env production --strict --tenant-role rls_definer
node scripts/check-tenancy-catalogue.mjs --env test --strict --tenant-role rls_definer
```

**Quote the flags beside every figure you record, and compare only against a reading taken with the same flags.** Run without them, the same production database reads **125 flagged**; with `--strict --tenant-role rls_definer` it reads **0**. `0.49.3`'s record quoted the flagless 125 and `0.50.0`'s the flagged 0, so the two records read as a 125-object improvement that never happened (nothing was re-owned between them; the `0.49.3` record now carries a correction). Write it as e.g. *"0 flagged (`--strict --tenant-role rls_definer`)"*, never as a bare number.

**It asserts:** every API-reachable view and security definer function is owned by `rls_definer` (or invoker, or named in its allow-list), **and every public table with row-level security carries a `definer_all` policy**. **Exit 0 is the pass.** **Exit 1** names each object: a view or function still owned by `postgres` (re-own it, as `0375` did), or a table with no `definer_all` (copy the policy block from `0375_reown_definers.sql`; without it every view over that table reads 0 rows, a blank page and not a leak). **Exit 2** means it could not read the catalogue: not a pass, run it again with the token. A finding is a fix in a new migration, not a reason to skip the check.

**Pull the main checkout before you apply, not after.** The step above assumes
`main` is current and does not say so. On `0.20.0` the five migrations were
applied and the deploy that should have followed within seconds was refused:

```
deploy: production deploys only from a clean, pushed main:
  - main and origin/main differ (6 behind / 0 ahead)
```

The PRs had been merged **on GitHub** and the local checkout had not pulled, so
production ran the old code against the new policies until someone noticed.
Two of that release's files narrowed read policies, so the window was not
cosmetic: empty medication, diet and vaccine lists, and an empty Contacts page.
The guard behaved correctly — it refused to ship the old release — but the
`Apply them first` line it prints one step earlier is generic, and in that state
following it is what opens the window. **Merge, pull, apply, deploy, in that
order**, and confirm `git status -sb` says neither ahead nor behind before the
apply rather than after it.

**The SAME refusal has a second cause and it is not yours: ANY other session merging into `main`.** The
backlog chat merges `backlog` into `main` in `C:DevelopmentAnimal_Shelter_App` every few minutes, and
every feature stream merges its own PR on green without being told to — each leaves `main` one commit
ahead, or behind `origin/main`, until the next pull. Measured 2026-12-06: a deploy was refused this way by
a feature stream's merge while the backlog session was holding, so **holding the backlog session is
necessary but not sufficient.**
That session merges `backlog` into `main` in `C:\Development\Animal_Shelter_App` every few minutes, and
each merge leaves `main` one commit ahead for the **~9 seconds** before the `post-merge` hook's push
lands. A deploy pressed inside that window is refused with `(0 behind / 1 ahead)` and **nothing is built,
uploaded or mailed** — `0.54.0` lost a press to it. **So before handing the production command over, ask
the backlog session to hold its merges until the deploy is verified**, and tell it when it may resume;
`git status -sb` saying neither ahead nor behind is a reading that can go stale in seconds, which is why
the ask is better than the check. `node scripts/deploy.mjs --env production --plan` runs every guard and
stops before building, so it is the cheap way to confirm the window is closed before he presses.

**The ten-minute build window is the dangerous half of the same fact, and since 2026-12-06 the deploy
catches it itself.** The opening guard runs once; a merge landing during the build used to change the
tree under the bundle with nothing looking again. The deploy now re-asserts the checkout after the build
and before anything leaves the machine, printing `deploy: checkout still the one cleared: <sha>, tree
clean.`, and **refuses rather than uploading** if `HEAD` moved or the tree went dirty
(`docs/decisions/2026-12-06-deploy-rechecks-the-checkout-before-upload.md`). **A refusal there is not a
flake** — it means something edited the checkout mid-build, and the deploy should simply be run again.

### Every column the code names exists (after the apply, production and UAT)

```bash
node scripts/check-query-columns.mjs --env production
node scripts/check-query-columns.mjs --env uat
```

Read-only. It reads every select, filter and write in `src/` and asks the database whether each column is there. **Exit 0 with *Every column it could read exists* is the pass; a named column is a stop**, because the page that names it will not load. Before the apply, the columns it lists should be exactly what the pending migrations add. `0.59.3` shipped without this and the animal page was down on production for two days: a migration had dropped a column two pages still selected, and typecheck, tests and build cannot see inside a string (`docs/decisions/2026-12-23-string-column-lists-are-unchecked.md`).

### Thai columns nobody can reach (after the apply, production and test)

```bash
node scripts/check-production.mjs translations-unlisted
node scripts/check-production.mjs translations-unlisted --env test
```

The CI job `translations-unlisted` reads migration files only, so it cannot see a `_th`
column applied to a live database another way, or one that predates it. This is the
live half: read-only, exit 1 and the column names if the database holds a `_th` column
that no `translatable_labels` row names and that is not in `DELIBERATE` (imported from
`scripts/check-translations-unlisted.mjs`, so the two cannot drift). Run it after the
apply, so a column the release adds and registers is judged as registered. Run it on
both: test is the database every stream shares, so a hand-applied column shows there
first. A name printed is a stop: register it in a migration, or name it in `DELIBERATE`
with a reason. Not a CI job; CI has no live database to ask
(`docs/decisions/2026-11-02-translations-unlisted-live-half.md`).

### Snapshot what the migration will change, before applying it

Promoted here after `0.40.2`, where the lesson was learned and half-missed in the
same release. **A migration that rewrites rows rather than adding columns needs a
before-picture, and the picture has to be of the thing it moves.**

`0257_card_grants.sql` recomputed every production role's `role_permissions` and
deleted anything that came from no card - on Lutan's ruling, and correctly. Its
own header promises a per-role `NOTICE` listing what was added and removed, and
calls that list *"the record of what to give back"*. **Two things then went
wrong, and neither is specific to that file:**

- **`RAISE NOTICE` output does not come back.** `apply-migrations.mjs` reaches
  Supabase through the Management API, which returns statement results only. So a
  migration's own narration of what it changed is **not** a capturable record,
  however clearly the file promises one. Do not plan to rely on it.
- **The snapshot taken was of the wrong table.** `check-production.mjs role-cards`
  was run before the apply - but `0257` does not change which **cards** a role
  holds, it changes which **cells** it has. `role-cells` was the one to take, and
  without it only one role's loss could be itemised afterwards.

So, before applying anything that rewrites rather than adds: **run the read-only
check that covers the table the migration writes, and keep its output.** For
anything touching roles or permissions that is `node scripts/check-production.mjs
role-cells` **and** `role-cards`, which take seconds together. Then re-run both
afterwards and put both in the record. `cards-union` and `role-cards-coverage` are
the after-checks that say whether the rebuild is self-consistent; they cannot tell
you what was lost, because by then it is gone.

**Two more readings (#rv4qk).** A migration that archives or drops supplier or Vendor contact rows (`0348`) is measured by `node scripts/check-production.mjs supplier-vendor-rows`: Vendor contacts and suppliers counted live vs archived, and whether the old view and columns are still there. It answers on both sides of the migration. And `check-production.mjs` takes `--env uat` as well as `--env test`, so when a migration is already on production but still pending on UAT, UAT's before-picture can be taken: `node scripts/check-production.mjs <check> --env uat`.

**The general form, worth keeping even when the next case looks different:**
reading production rather than reasoning about it is the rule `0.40.1` established
- and this release obeyed it and still came away with a gap, because it read the
wrong thing. **Read the table the change actually writes.**

## 6. Deploy

Deploy **test first** where the release allows it. Check what is on test before
overwriting it — it is sometimes deliberately an integration build that exists
nowhere else:

```bash
curl -s https://test.lannacare.org/api/version
curl -s https://uat.lannacare.org/api/version
```

**The order is test, then UAT, then production**, with the three Worker builds
strictly one after another (see *never run two WORKER deploys at once* above).

**CHANGED 2026-11-16 ON `0.47.1`: UAT NOW GOES BEFORE LUTAN'S COMMAND, NOT AFTER IT.** This read
*"test, then production, then UAT"* for the same reason it now reads the other way round — **his is
the one that must not be killed** — and putting him last serves that reason strictly better,
because then **nothing of ours runs after his at all.** With UAT at the back the release manager
holds a ten-minute build that must not start until his has finished, so if he steps away it either
waits indefinitely or races him. On `0.47.1` his deploy failed once on an expired Cloudflare token
and had to be re-run, which left UAT queued behind a command that might restart at any moment; put
to him, he chose UAT first, and it was clean. `#uatwk` had already named this as option (c),
*"the cheapest option, which needs no decision from anyone"*.

**The second reason, and it is the one `#uatwk` exists for:** `deploy.mjs --env uat` refuses
anything but a written-down release, and feature PRs merging behind a release refill `unreleased`.
Deploying UAT **while the tree is still the released tree** removes that race entirely. On `0.47.0`,
with UAT last, three feature PRs merged during the production build and UAT's Worker was shut out
for a whole release.

### `DNS-RETRY` lines during any Worker deploy — a long wait that is not a hang

**Applies to all three Worker deploys (test, UAT, production).** This machine sometimes loses DNS
altogether for tens of seconds (`#dnsgp`: about 23 s on `0.50.0`, and a plain `git push` hit it too).
When that kills the upload after a finished build, `deploy.mjs` retries the upload by itself. What you
will see, in order:

- `deploy: DNS-RETRY 1 of 4: … the machine-wide DNS blackout (#dnsgp). Retrying in 5s with the same build (no rebuild).`
- `deploy: DNS-RETRY waiting, …s until retry N of 4…` every 5 seconds while it waits, then `retrying now.`
- On success: `deploy: DNS-RETRY: … succeeded on retry N of 4. Note it in the release record (#dnsgp).`
- If it never clears: `deploy: DNS-RETRY: gave up after 4 retries (#dnsgp).`

**How long it can last:** up to four retries, waiting 5, 10, 20 and 30 seconds before each — **65
seconds of waiting in all, plus each upload attempt's own time** (`DNS_RETRY_DELAYS_MS` in
`scripts/lib/dns-retry.mjs`). Leave it alone for that long; it is working.

**It never rebuilds.** Each retry re-uploads the same `.open-next` output and re-checks the Server
Actions key first, as `--skip-build` would. **Only one failure is retried:** a `getaddrinfo`
`ENOTFOUND` that the net trace recorded inside that wrangler run. **Everything else still fails at
once** — a bad or expired token, a deleted Worker, bad config, a DNS error of another kind
(`EAI_AGAIN`), a timeout, or a build failure. If it gave up, the build is still good: re-run with the
`--skip-build` check below rather than rebuilding.

**A deploy that landed on a retry is worth one line in the release record** — the `DNS-RETRY` lines
and which retry landed it. That record is what `#dnsgp` is still waiting for.

### Before the production Worker deploy: the two Cloudflare values reach the Worker AND the Pi, in two steps (#nodep)

**Production's "Attach now" button needs `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` on BOTH machines,
and the Worker deploy alone gives it only one.** Demonstrated on test, 2026-12-02: after
`node scripts/deploy.mjs --env test --secrets --no-mail` ("19 secrets successfully created", both names among them) the
Pi still had neither, and the Pi is what serves the console's pages, so every press would have answered "no Cloudflare
key" (`cfNoToken`). Both names are `where: "both"` in `scripts/lib/runtime-config.mjs`. Do both, in this order:

1. **The Worker:** push only the two names, as in "Never add `--secrets`" below (this step said to deploy with `--secrets`
   until 2026-12-29).
2. **The Pi:** append the two names to the production checkout's **`.env.deploy.production`** (that clone has no `.env.local`; `loadEnv` reads the overlay, and `CLOUDFLARE_ACCOUNT_ID` is an `ACCOUNT_KEYS` name whose non-empty overlay beats the shell, measured 2026-12-02, `docs/releases/2026-12-02-0-52-1.md` addendum 2) **over ssh with each value on stdin, never
   on the command line** (a command line is read by `ps` and kept in shell history; take a timestamped backup of the file
   first), run `node scripts/pi/write-env.mjs --env production` there to regenerate `.env.production.local`, confirm the
   file now carries both names (key names only; print no value), then `sudo systemctl restart lanna-care`.

Skip step 2 and the Worker looks right while the button fails on the Pi. Never write a value into this repository, a PR
or a command line. Which Cloudflare permission the token holds, and what to expect from a press:
`docs/decisions/2026-11-29-shelter-address-no-deploy.md`.

### Never add `--secrets` to a production deploy without comparing names first

`--secrets` sends **every** secret in the local production settings, not the one you are thinking of. Compared on 2026-12-29
(`0.63.0`), it would also have sent two mail secrets the Worker has never held, and a `GOOGLE_DRIVE_ROOT_FOLDER_ID` that points
at an abandoned copy of the shelter's files (`#drtre` t3). It refuses the dev-only `GOOGLE_OAUTH_*` values and offers
`--allow-dev-fallthrough`: do not take it.

To add a new setting, compare `wrangler secret list --env production` with what would be sent, ask Lutan, then push only the new
names with `wrangler secret bulk --env production`, and list again. The four `BACKUP_R2_*` names (`#wsadd`) went up that way on
2026-12-29 and are done; `node scripts/check-backup-reach.mjs --env production` must say PASS.

### Worker, production — Lutan runs this

```bash
node scripts/deploy.mjs --env production
```

**Not `npm run deploy:prod`.** `npm.ps1` is blocked by PowerShell's execution
policy on this machine (`npm : File C:\Program Files\nodejs\npm.ps1 cannot be
loaded`). `npm.cmd run deploy:prod` works, but the bare `node` form has no
wrapper to go wrong and is what should be handed over.

**`Authentication error [code: 10000]` after a few minutes is the OAuth token expiring MID-UPLOAD,
and the remedy is the same command again — NOT `wrangler login`.** Met on `0.47.1`. The deploy's own
output now names the credential in use (`deploy: wrangler auth: …`), so read that line first. If it
says *wrangler's own OAuth login*, this is the failure you are looking at: nothing was
half-deployed, because the request that failed is the one that creates a version, and a plain retry
works. **Wrangler suggests `wrangler login` and it is wrong** — the scopes it names (`k2.*`) are
nothing this app uses, and it has usually already refreshed the token on its way out, which the
mtime of `…/.wrangler/config/default.toml` will show against the error's own timestamp. **The
durable fix is a scoped `CLOUDFLARE_API_TOKEN` in `.env.deploy.production`**, which does not expire
mid-build; `docs/decisions/2026-11-16-deploy-cloudflare-api-token.md` names the three permissions
and says why it must not go in `.env.local`. And **do not offer `--skip-build` to make the retry
quicker** unless the leftover `.open-next` can be shown to belong to *this* environment: a test
deploy in the same checkout leaves one that would point production at the dev database.

**How to show it, in about two minutes** (moved here from the `0.50.0` handover, where it was first used on UAT's retry):

1. Count each environment's Supabase project ref in the bundle (the refs are in the Desktop notes, not here):

   ```bash
   for ref in <this env's project ref> <dev's> <production's>; do printf "%-24s " "$ref"; grep -rl "$ref" .open-next | wc -l; done
   ```

2. Check the bundle's newest files are from this environment's own build:

   ```bash
   find .open-next -type f -printf '%TH:%TM %p\n' | sort -r | head -2
   ```

3. Open at least one hit you did not expect (`grep -o ".\{60\}<ref>.\{60\}" <file>`) and read it in context.

The env being deployed should have the hits and the other environment you could be confusing it with none, and the timestamps should be that env's own build. **The count is not the proof; reading a hit is.** On `0.50.0` it read 20 for UAT, 5 for dev and 0 for production, and **reading one dev hit in context showed a hard-coded comparison in the app's own code** (`"https://<uat>.supabase.co".startsWith("https://<dev>.")?"dev":…`), not a stale bundle. A count alone looks like contamination; open at least one unexpected hit before deciding. Also: the retry's log has **no `strip-baked-env` line**, because `--skip-build` skips that stage — take that figure from the failed attempt's log, which built completely, and do not record it as unread.

**A DIFFERENT FAILURE, NOT TO BE CONFUSED WITH THE ONE ABOVE: the stored login is GONE (`--env test`).**
If a retry fails *harder* — *"In a non-interactive environment, it's necessary to set a
`CLOUDFLARE_API_TOKEN`"* — wrangler's browser login has expired outright and no retry can recover it
(met on `0.47.10`). Since 2026-11-22 test can have a token of its own: a gitignored
**`.env.deploy.test`** holding `CLOUDFLARE_API_TOKEN=…` (same three permissions as production's;
`docs/decisions/2026-11-22-test-deploy-token-file.md`). **The file is optional**: without it
`--env test` runs on `.env.local` and the OAuth login exactly as before, so `npx.cmd wrangler login`
is still the fallback. Lutan creates the token; Claude never does. Never put it in `.env.local`.

Hand it over **with a `tee`**, because the lines worth reading print before a
three-minute build and scroll out of the terminal buffer:

```bash
node scripts/deploy.mjs --env production | tee .local/deploy-<version>.log
```

**Hand over that one line and nothing more.** This example read
`mkdir -p .local && node scripts/deploy.mjs …` until 2026-10-23, and **it could
not have run in his shell**: `&&` is not a statement separator in Windows
PowerShell 5.1 and `mkdir -p` is not a PowerShell flag, so it would have failed
to parse and run *neither* half. That is this document's own standing rule — do
not hand Lutan a command you have not confirmed runs in his shell — broken by the
document itself, in the one command it exists to get right, a few paragraphs above
where it names the `&&` trap explicitly. It survived this long because each
release manager fixed it silently on the way past instead of fixing it here.

`.local/` already exists by then: the release manager's own test deploy creates
it, and it is gitignored (`.gitignore:59`). Confirm rather than assume —
`ls -d .local` and `git check-ignore -v .local/deploy-<version>.log` — since an
untracked file in the main checkout is what refused his deploy on `0.38.2`.

**Read the log while the build runs; do not infer anything from whether the file is there yet.**
Lutan reported (`0.52.0`, `0.52.1`) that PowerShell's `tee` writes through: the file was on disk
two minutes in at `0.52.0`, and 15 seconds in at `0.52.1` (18,722 bytes, growing). An
earlier version of this runbook claimed the opposite (that `Tee-Object` buffers and
`.local/` stays empty for ten minutes), and a release manager repeated it to him in
bold. **Neither claim is something this repo can prove**: `scripts/deploy.mjs` writes no
log of its own and no release record kept the timing, so the procedure does not depend
on either. Do this instead:

1. **Read his terminal first** (`mcp__terminal__read_terminal`, generous `lines`): it
   has the whole log live, including `deploy: production → Supabase project <ref>
   (<sha>)` and the `Next.js version :` banner.
2. **The file may also be readable live**: `ls -l .local/deploy-<version>.log` twice
   a few seconds apart; a growing size means it is. Decode it as below.
3. **An absent or empty file is not evidence the handover was ignored** (on `0.41.0`
   that inference was made and was wrong). Never ask him to re-run anything on that basis.

**Report progress before any step that takes over a minute**, in one line saying what is
running and when you will next speak: it is what stopped Lutan asking four times whether the
session was alive. **Before the Worker build starts, say plainly that it takes about
fourteen minutes**, so the silence is expected.

**A second, different mechanism bites AFTER the deploy has finished: his log is
UTF-16, so a plain `grep` of it matches nothing and reads as an empty log.**
In Windows PowerShell 5.1 `tee` is `Tee-Object`, which writes UTF-16LE. The
buffering above explains a file that is absent *during* the build; it does not
explain a file that is present and unsearchable, so a release manager who has read
that paragraph can still draw the same false conclusion. On `0.47.5` the file was
27,966 bytes and the first `grep` returned no lines. So, once the deploy is done:

1. **Check the size first:** `ls -l .local/deploy-<version>.log`. Non-zero means
   there is a log, whatever `grep` says.
2. **Decode, then search:**
   `tr -d '\000' < .local/deploy-<version>.log | grep "deploy: production"`.
3. **The tell is the byte-order mark:** `head -c 2 .local/deploy-<version>.log | od -c`
   printing `377 376` means UTF-16LE.

Only the log Lutan's PowerShell `tee` writes is affected. The `--env test` and
`--env uat` deploys are run by Claude from Git Bash, whose `tee` writes plain
bytes, so they need no decode. (A log `deploy.mjs` wrote itself would not depend
on the shell, but that is a code change, not a procedure line; not done here.)

The `deploy: production → Supabase project dbkodyyxxhtygxcxmfcu (<sha>)` line
was missed for this reason on `0.15.0`, `0.15.1` and `0.16.0` — three releases
running, each time recorded as a gap and each time settled indirectly. Also read
`strip-baked-env: removed N env var(s)` and the `Server Actions key <fingerprint>`
line, which must match what the Pi build printed.

**THE SERVER ACTIONS KEY IS PER ENVIRONMENT — THERE ARE THREE, NOT ONE — AND THE
DEPLOY'S OWN WORDING INVITES THE WRONG READING.** It prints *"the Pi's build must
print the same"*, which reads as one global key. It is not. **Compare WITHIN an
environment only:** production Worker against production Pi, test against test,
UAT against UAT. On `0.47.9` the three pairs were `cbd55beae8d8`, `ecc41837fc0b`
and `cdeca9cbc4de` — all matching, and any two of them put side by side look
exactly like a release that has gone wrong. Promoted here 2026-11-21, after that
release briefly read production's key against test's.

**Setting a production secret by hand** (`wrangler secret put`) makes a new Worker
version from the same code with no tag, so the Release tile on `/admin/status`
goes amber ("The Worker has no release tag") until the next deploy through
`deploy.mjs`. That is expected and not a regression. The check cannot tell it from
a deploy that skipped the script, so if nobody set a secret, ask who deployed.
(`docs/decisions/2026-10-16-untagged-worker-stays-amber.md`.)

This deploy is also what **mails the admins** on a major release. The Pi deploy
does not mail, and neither does test (`RELEASE_MAIL_ENV` is `""` there).

### Worker, test — Claude runs this

```bash
mkdir -p .local && node scripts/deploy.mjs --env test | tee .local/deploy-test-<version>.log
```

**`tee` it, and never pipe it through `tail`.** The production deploy above is
`tee`'d because the lines worth reading print *before* the long build; that is
equally true of the test deploy, and `0.38.2` lost them by running
`node scripts/deploy.mjs --env test | tail -40`. `tail` discards exactly the head
of the log that matters — the `deploy: test → Supabase project <ref> (<sha>)` line
and `strip-baked-env: removed N` — so the record had to say that test's count was
never read. Both facts were recoverable from the bindings printout and
`/api/version`, which is luck rather than method. `tee` passes the status through
and keeps the whole log; `tail` costs a ten-minute rerun to recover one line.

### Worker, UAT — Claude runs this, second of the three, before Lutan's

```bash
mkdir -p .local && node scripts/deploy.mjs --env uat --no-mail | tee .local/deploy-uat-<version>.log
```

**Run it from the MAIN checkout, and nowhere else.** `worktree.mjs` copies only
`.env.local`, so a worktree has no `.env.deploy.uat` at all and the deploy would
resolve the wrong project or refuse.

**Read the project line before anything else.** It must say
`fsjagxmxjosauwmxwype`. If it names `qxkmhwybjggxvsfxsxbd` (dev) or
`dbkodyyxxhtygxcxmfcu` (production), **stop** — that is UAT about to be pointed at
somebody else's data. The deploy has its own refusal for dev's Supabase secrets
leaking in from `.env.local`, which no flag overrides, but read the line anyway.

**Lutan's shell exports a `SUPABASE_ACCESS_TOKEN` for the other Supabase account,
and it beats the one in `.env.deploy.uat`.** If the project line looks wrong, that
is the first thing to check: `env -u SUPABASE_ACCESS_TOKEN node scripts/deploy.mjs
--env uat …`, or clear it from the window
(`Remove-Item Env:SUPABASE_ACCESS_TOKEN` in PowerShell).

**`--secrets` is for the first deploy and for a release that CHANGES one of UAT's
secrets, not for every release.** Part 6 of `docs/uat-finalisation.md` used it
because UAT had none yet. A routine release does not need it, and pushing secrets
you have not changed is a way to overwrite a good value with a stale one.

**`--no-mail` no longer carries the whole weight, and write it anyway.** UAT's
Worker has `RELEASE_MAIL_ENV: "UAT"` (it mails only once it holds `RESEND_API_KEY`, which it does not, on purpose), and **UAT's database holds
production's real people** — so before 2026-11-08 a major release deployed to UAT
with the flag forgotten would have mailed every real admin from a test site. Since
2026-11-08 `deploy.mjs` will not mail from UAT unless `--mail` is given in words,
and it says so in its own output and in `--plan`. Keep writing `--no-mail`: it
makes the intent readable, and belt-and-braces is the right shape when the failure
is "real people were emailed".

**Then bring UAT's Pi clone to the same release** (below), so the Pi and the Worker
fallback run the same code.

### The Pi — Claude runs this

Production is served by the Pi; the Worker is the fallback. A Worker deploy alone
does **not** update what users see.

**But the converse is also true, and it is less obvious: a Pi deploy does not
update the response *headers*.** The Worker adds them
(`worker/security-headers.mjs`), so the Content-Security-Policy, and anything
else set there, changes at the moment the **Worker** deploy runs — which on
production is Lutan's command. See the trap below before verifying any
header-related change.

**And a Pi build DOES change what a `wrangler.jsonc` var says, for every var the Pi reads** (#flrwh). If section
3's `check-wrangler-var-steps.mjs` named any change as applied at the Pi build, its guard is done **before this
step**: for `PUBLIC_SITE`, the shelter's own `public_site` read back as wanted on production before the production
Pi build starts.

```bash
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh'
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App_test && ./scripts/pi/deploy-pi.sh --env test'
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App_uat && ./scripts/pi/deploy-pi.sh --env uat'
```

### EVERY PI COMMAND HERE NAMES `lanna-pi-mesh`. `lutan@lanna-pi.local` ONLY WORKS FROM THE HOME NETWORK

**Changed 2026-11-28 (#rbkpi): the commands now name the mesh directly**, because it works from every network including home, and the old shape asked the reader to substitute a name by hand in every command. `ssh lutan@lanna-pi.local` is the home-only alternative, kept here as a note; it is never needed.

**Promoted here 2026-11-15 after `0.47.0`, where this cost Lutan the third touch on a release whose
target is two.** The name above is not resolved by mDNS: `~/.ssh/config` rewrites it to the Pi's
address behind the FR205, which exists **only on the home network**. Run it from a machine on any
other network — a different Wi-Fi, a tethered phone — and `ping` gets nothing and SSH times out.

**Read the served headers before you conclude anything about the Pi**, because a timed-out SSH and a
dead Pi look identical from here and are not the same thing at all:

```bash
for h in lannacareforanimals.org test.lannacare.org uat.lannacare.org; do curl -sI "https://$h/login" | grep -i x-lanna-served-by; done
```

**Three `pi` answers mean the Pi is healthy and it is your path that is broken.** On `0.47.0` that
was exactly the case: all three sites were being served by the Pi throughout while this machine
could not reach it, and the first conclusion drawn from the timeout was almost that the box was down.

**Then go over the mesh: use `lanna-pi-mesh`.** NordVPN Meshnet is up on the Pi **and** the laptop
permanently (installed and signed in on the Pi 2026-11-06; *Management SSH, anywhere* recorded
**IN PLACE** in `docs/decisions/2026-11-07-network-review-closed.md` and
`docs/as-built-2026-11-13.md`). **Lutan added an `~/.ssh/config` alias for it on 2026-11-15**, so
there is nothing to look up: every command in this section already names `lanna-pi-mesh` —
`setsid nohup`, the detached logs and `check-assets.mjs` included. All three Pi builds on `0.47.0` ran that way with no other difference.

```bash
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh --ref <release sha>'
```

- **It works from the home network too**, so when in doubt just use it. The home block is
  IP-restricted to this PC's two home addresses, which is why it fails from anywhere else — and why
  it will also fail from this PC on a different Wi-Fi.
- **`ssh -G lanna-pi-mesh` is the one-line check** that the alias is in place; it should print the
  mesh host name, `port 22` and `user lutan`. **Port 22, not 2222** — the mesh reaches the Pi's own
  sshd with no FR205 forward in the path, so drop any `-p` you were passing.
- **If the alias is missing** (a rebuilt machine, a fresh profile), the mesh host name is in the
  private network notes on Lutan's Desktop, per `CLAUDE.md`'s rule that the value lives in the
  Desktop notes and the meaning lives here. **Use the name, not the mesh number** — one attempt by
  the bare number was refused on 2026-11-07 and the name has always worked.

**Do not put this to him as a question.** The route is already recorded as in place; asking is what
cost the third touch.

**Three clones now, one per environment** — `~/Animal_Shelter_App`,
`~/Animal_Shelter_App_test`, `~/Animal_Shelter_App_uat` — serving
`lanna-care`, `lanna-care-test` and `lanna-care-uat` on ports 3000, 3001 and 3002.
They are on the Pi, not the main checkout, so they never collide with a Worker deploy.

**BUT DO NOT RUN ALL THREE AT ONCE. THE PI HAS 4 GiB OF RAM AND THE OOM KILLER TAKES ONE.**
Corrected 2026-11-11 on `0.44.2`, where this line said *"they build in parallel safely"* and it is
not true for three. Three parallel `next build` runs exhausted memory: the production build died with
a bare **`Killed`** in its log, and the Pi had also **rebooted at 08:39** mid-build a few minutes
earlier, killing an entire first round of all three. The journal is not persistent on that box
(`journalctl --list-boots` shows only the current boot), so the reboot's cause is **not established**
— but the correlation with three concurrent builds is the only thing that changed.

- **UAT FIRST, then production, then test.** UAT's service is the only one that may not write to its own folder, so it is the only one that shows a start-up that writes files (`0.62.0`, `docs/decisions/2026-12-28-content-start-writes-nothing.md`). Read it as started before production's build begins.
- **Run them ONE AT A TIME.** Read each one's closing lines before starting the next. One build takes
  about five minutes, so serial costs ten extra minutes and buys a release that does not half-land.
  **This said "or at most two" when it was written on 2026-11-11, and that was corrected the same day
  from a figure already in the repo:** `scripts/pi/setup.sh` step 2b records that **`next build` peaks
  above 6 GB on this 4 GB Pi**, which is why it adds a 4 GB swap file and why `deploy-pi.sh` refuses
  below ~6 GB. So **one** build already needs swap to fit; two want ~12 GB against about 10 GB of RAM
  plus swap, and three were never possible. The OOM kill was predictable from that comment, and
  "at most two" was a guess dressed as a limit.
- **The failure is SAFE, and read it rather than fearing it:** `deploy-pi.sh` discards `.next.new`
  and never touches `.next`, so the clone keeps serving the old version and prints
  `BUILD FAILED — discarding .next.new` then `DEPLOY FAILED — NOTHING NEW IS BEING SERVED`. Rebuild
  that clone alone and it succeeds — it did, first try, with 3.0 GiB free.
- **Before theorising about the machine, run the prescribed `du -sh .next .next/cache node_modules`
  comparison** (`CLAUDE.md`, *When a Pi build is killed*). On `0.44.2` it exonerated the cache: both
  clones read `1.3G` `.next` and `1.2G` `node_modules` with no `.next/cache` at all, so it was memory
  and not the 2026-10-19 cache-bloat fault.
- **`free -h` on the Pi is the one-line check**: 4.0 GiB total. Two builds fit; three do not.

**The UAT one restarts itself since 2026-11-09**, when `/etc/sudoers.d/lanna-care-restart`
gained UAT's two commands (*What UAT needed once*, item 2). Before that it stopped at its
last step for a password, leaving `.next.new` swapped and the service not restarted — so
a release record written before that date reporting exactly that is describing the old
state, not a new fault.

**Run it detached with a log, and run the `ssh` itself in the BACKGROUND from the start.** The build
on the Pi is genuinely detached, but the SSH session that started it **stays open until the build
finishes** (corrected 2026-11-28 after `0.50.0`: this said `… & sleep 20; tail` as if it returned in
20 seconds, and it does not). Run in the foreground, the tool's 120-second timeout moves it to the
background mid-build and **reads exactly like a hang** — one wasted call per build, three per release;
the build itself is unaffected. (A Worker deploy that seems stuck after its build is a different wait:
see *`DNS-RETRY` lines during any Worker deploy* above.) So start it with the tool's run-in-background option:

```bash
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App && rm -f ~/deploy-prod.log && setsid nohup ./scripts/pi/deploy-pi.sh > ~/deploy-prod.log 2>&1 < /dev/null'
```

and read progress with a **separate** call that greps **on the Pi**:

```bash
ssh -n lanna-pi-mesh 'grep -inE "fingerprint|serving|check-assets|FAILED|restarting under|running" ~/deploy-prod.log; tail -5 ~/deploy-prod.log'
```

**`ssh -n`, and the `grep`/`tail` inside the quotes.** Never pipe the ssh into a local `| head` or
`| tail`: the local side buffers and reads nothing, and that is the most-breached rule in release
work. Use `deploy-test.log` / `deploy-uat.log` for the other clones. Mesh SSH has timed out once
mid-release and worked on the retry: retry once, and check the served headers (above) before
concluding anything about the Pi.

**Check the log has `deploy-pi: restarting under the script from <sha>`.** That line means the
script from the release commit is the one that ran, so its guards (swap, `.next.prev`, asset
check) are live on this very deploy. If a clone's `deploy-pi.sh` predates that fix (the first
deploy that brings it in), the line is absent and the guards the release added did NOT run: do
them by hand (swap, `node scripts/pi/check-assets.mjs`) and say so in the release record. The script ends with
`deploy-pi: lanna-care running` and a `served by: x-lanna-served-by: pi` line it
checks itself.

### Purge the Cloudflare cache — Claude does this, after every Pi deploy

A Pi deploy rewrites `.next` while requests keep arriving, and Cloudflare keeps
whatever it saw at `/_next/static/**` for a year. From the **main checkout**, after
both Pi builds:

```bash
node scripts/purge-cache.mjs --env production
node scripts/purge-cache.mjs --env test
```

**The first line covers all FOUR production hosts, in two zones** (#cjpzn, 2026-11-27):
`lannacareforanimals.org` + `www.` (`CLOUDFLARE_ZONE_ID_LANNACAREFORANIMALS`) and `cooperjaidee.org` + `www.`
(`CLOUDFLARE_ZONE_ID_COOPERJAIDEE`). The list lives in `scripts/lib/purge-zones.mjs` and a unit test fails if
`wrangler.jsonc` binds a host no zone covers. **What you see when a zone is skipped:** a line
`purge-cache: NOT PURGED — cooperjaidee.org and www.cooperjaidee.org: CLOUDFLARE_ZONE_ID_COOPERJAIDEE is missing …`,
the other zone purged and re-checked as normal, a closing `finished, but NOT PURGED: …` line, and **exit 1**.
That is not a reason to stop the release: purge the named zone by hand in Cloudflare (that zone → Caching →
Configuration → Purge Everything) and carry on. A `REFUSED by Cloudflare … 10000` on one zone means the token is
not allowed on it. **SUPERSEDED 2026-12-07: it can, and the purge exits 0 on BOTH production zones.** This read *"as of
2026-11-27 production's purge token cannot see the `cooperjaidee.org` zone, so until Lutan widens it and the zone
id is added, expect this exit 1 and purge that zone by hand"* — and a release manager meeting exit 0 would have
gone looking for what the purge missed. **Measured on two consecutive releases**, `0.54.1` and `0.54.2`, both
printing `purged everything for cooperjaidee.org and www.cooperjaidee.org` with **no hand step and exit 0**.
`0.54.1` recorded it and deliberately did not edit this line, on the grounds that deleting a dated caveat wants a
second confirmation; `0.54.2` is that confirmation. **What still holds:** a genuine `NOT PURGED` line, a
`REFUSED by Cloudflare … 10000`, and the exit 1 that comes with them all mean exactly what they say, and the
by-hand fallback (that zone → Caching → Configuration → Purge Everything) is unchanged. The original reading is
in `docs/decisions/2026-11-27-purge-missing-zone-fails-after-purging.md`.

**The second line covers test AND UAT.** They are one Cloudflare zone (`lannacare.org`), a purge is
zone-wide, and the script re-checks both sites' stylesheets after it. `--env uat` does exactly the same;
use either, not both. Both read the zone's credentials from `.env.deploy.uat` (a token that can reach
`lannacare.org` only), since 2026-11-09 (`#prg4z`, `#pz3tk`).

It purges the zone and then proves the purge took rather than trusting the API's own
"success": where it can it re-runs the asset check, and where it cannot it prints the
command to run on the Pi. **It runs here, not on the Pi, so no Cloudflare credential
lives on the internet-facing box** —
`docs/decisions/2026-10-18-purge-from-the-deploy-machine.md`.

It needs `CLOUDFLARE_PURGE_TOKEN` in `.env.deploy.production` (an API token scoped to
**Zone → Cache Purge** on the one zone; `CLOUDFLARE_ZONE_ID` is already there, so
this is one new value). **The token expires 2027-12-31 — renew it before then, or the purge step starts refusing.** **If it is missing the script refuses and names exactly what
to create**, and the fallback is unchanged — **Cloudflare dashboard → Caching →
Configuration → Purge Everything**, which is Lutan's step — then re-run the check on
the Pi:

```bash
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App && node scripts/pi/check-assets.mjs --url https://lannacareforanimals.org/'
```

The script builds into `.next.new` and renames it over `.next` only once it compiled, so a request never meets a half-written build; it probes the Pi on loopback **with the origin key** (production answers `Forbidden` without it); and the asset check below runs from an exit trap, so a failure in an earlier step can no longer skip it. A `DEPLOY FAILED` banner is believed — but if the probe line says `serves 'nothing'`, confirm with `https://lannacareforanimals.org/api/version` before rolling back, and **run the asset check by hand either way**.

`deploy-pi.sh` already runs that check as its last step and **fails loudly** if the
served stylesheet differs from the build; a red result there means purge, then re-run.
**Purge even when the check is green**: it only samples the edge it reaches, and a
phone on mobile data may reach another. Symptom of a missed one: the app renders with
no styling (white, serif, no orange) while the content is current.

**One caveat before you rely on any of this:** a change to `deploy-pi.sh` takes
effect on the **next** deploy, not the one that ships it — the script checks out the
new ref over the file bash is already executing. On a release that changes it, run
its checks by hand (`docs/releases/2026-10-18.md`, Defect 1).

### Home screen icons — Claude does this, after the Worker deploys

`node scripts/sync-home-icons.mjs --env production` redraws every card's icon from the route registry and replaces the files in the shared Drive folder "Home screen icons" (8 images a card, about 350 files, a few minutes). Run it once per release, after the deploys, so the folder matches the cards that are now live. It deletes nothing; a re-run leaves no duplicates. `--local <folder>` draws the images without touching Drive. Lutan does nothing. If it fails, say so in the record and carry on: the app page still draws icons in the browser, only the shared folder is out of date.

### When a Pi build is killed

If one clone builds and its twin does not on the same machine, run `du -sh .next .next/cache node_modules` on both **before** theorising about the machine. A bloated `.next/cache` (4.4 GB on 2026-10-19) starves the build; `deploy-pi.sh` now removes it above 1 GB. A failed build prints a boxed `DEPLOY FAILED` banner and exits 1; a deploy also fails if `/api/version` does not show the new version.

### The platform wording queue fills itself (#y1dqu t5)

Every Worker deploy ends by printing `deploy: platform wording queue: … added, … updated, … removed`, for the database it deployed to; nobody does anything.
**If it prints `was NOT filled` instead,** the site is out and fine; run `node scripts/fill-platform-wording.mjs --env <name>` from the main checkout
(production's is the one the console shows).

## 7. Verify

`docs/release-smoke-test.md` is the checklist. What can be done without an
account:

```bash
curl -s https://lannacareforanimals.org/api/version
curl -s https://test.lannacare.org/api/version
curl -s https://uat.lannacare.org/api/version
ssh lanna-pi-mesh 'cd ~/Animal_Shelter_App && git log --oneline -1; cd ~/Animal_Shelter_App_test && git log --oneline -1; cd ~/Animal_Shelter_App_uat && git log --oneline -1; systemctl is-active lanna-care lanna-care-test lanna-care-uat'
```

**Ask both endpoints on all three, not just `/api/version`.** `/api/version` is
answered by the app the Pi is running; `/api/releases/current` is bundled into the
Worker. They disagree exactly in the window between a Pi deploy and its Worker
deploy, which is the window UAT now sits in while it is deployed last:

```bash
for h in lannacareforanimals.org test.lannacare.org uat.lannacare.org; do curl -s "https://$h/api/releases/current"; done
```

**And confirm UAT is still served by the Pi**, because its Worker rendering every
page is what put it over Cloudflare's free CPU limit in the first place (627 errors
on 5 November):

```bash
curl -sI https://uat.lannacare.org/login | grep -i x-lanna-served-by
```

`pi` is right. `worker` means UAT's service is down and the fallback is carrying it
— a finding, not a pass.

**`lannacare.org` is not a check of anything any more.** Since 2026-11-08 it 301s
to `lannacareforanimals.org`, so curling it tells you about production. Several
paragraphs in older release records read it as UAT; they were right when written.

The edge-cache check must be done **in a real browser**, not with curl — curl
sends no `locale` cookie and gets `BYPASS` every time, proving nothing. From the
browser pane, fetch the page twice and read `x-lanna-cache` and
`x-lanna-served-by`.

Everything behind sign-in is Lutan's, and so is the signed-out public tour while
`PUBLIC_SITE` is `locked` — anonymous visitors get the "STAFF TESTING SITE" gate,
so `/`, `/adopt` and the rest cannot be checked without an account.

**Drift, every database, explicitly.** `--status` prints a comparison, but run
the named check and quote it, because it is the one that reads as a drift check
to whoever reads the record afterwards:

```bash
node scripts/apply-migrations.mjs --drift production
node scripts/apply-migrations.mjs --drift test
node scripts/apply-migrations.mjs --drift uat
```

Each must end `No drift: <env> matches origin/main`, with `0` in each direction.
Dev matters as much as production: it is the database test runs against, so
drift there invalidates test as a pre-production check.

**`--drift uat` reads like the other two** since 2026-11-08 (the `database_read` refusal before then
was the shell's token from the other account). `node scripts/assert-schema.mjs --env uat` is the
weaker reading (it does not report schema ahead of code); if you ran only that, say so.

**Confirm the release mail actually arrived — do not stop at "sent 1".** The
deploy prints `deploy: release mail for <version> [UAT]: sent N, skipped M`;
that is the relay accepting it, not delivery. Check the inbox for the message
from `releases@lannacareforanimals.org` with the version in its subject.
**For the production mail, read the title and the sender's name too:** the subject must start
`[Production]` and the name must not say *UAT*. `0.42.0` and `0.43.0` went out titled *"[UAT] Lanna
Care release …"* from *"Lanna Care UAT"*; `RELEASE_MAIL_ENV: "Production"` was set and read in the
production deploy on 2026-11-06 (`0.43.3`). **SUPERSEDED 2026-12-08: the fix is PROVED, twice, so stop
waiting for the proof** — this read *"no release has mailed since, so the first minor release after
that is the proof"* (`#w4k9n` (e)), which was true when written and is not now. **`0.54.0`
(2026-12-06) delivered `[Production] LCA release 0.54.0: …`, and `0.55.0` (2026-12-08) delivered
`[Production] LCA release 0.55.0: …` from "CooperJaidee Production"
<releases@lannacareforanimals.org>, read in the inbox both times** — the second confirmation a dated
caveat wants before it is retired, the same bar `0.54.2` used to delete the purge caveat. **Keep
reading the subject and the sender anyway**: if one ever says UAT that is a fault to record, and the
check costs one glance.
`lannacareforanimals@gmail.com` is expected to be skipped with
`E_RECIPIENT_NOT_ALLOWED` — the shelter's own address refused by the relay, a
known open question, not a delivery failure.

## 8. Record it

Copy `docs/release-smoke-test.md` into `docs/releases/<yyyy-mm-dd>.md` — or add a
`## <version>` section to that day's file if one already exists, as 2026-10-02's
holds four. Fill in the header (deployed SHA, PRs, migrations, run by), what was
checked, and **what the record cannot say**. Commit it on a feature branch and
open a PR — never straight to `main`, the record included (Lutan, 2026-10-03;
`0.15.0`'s record was pushed to `main` and had to be reverted). It is a record,
not a gate.

---

## Traps

Every one of these cost real time. They are not hypothetical.

**PowerShell blocks `npm` and `npx`.** `npm.ps1 cannot be loaded because running
scripts is disabled on this system`. Hand over `node scripts/<script>.mjs`, or
`npm.cmd` / `npx.cmd`. Never `npm run …`.

**`&&` and `||` do not exist in Windows PowerShell 5.1.** Lutan's shell is
`powershell.exe`, not PowerShell 7: `&&`, `||`, `?:` and `??` all belong to 7.
A command joined with `&&` fails to parse, so **neither half runs** — and the
half you will assume ran is the second one. Hand over **one command per line**,
or `A; if ($?) { B }`. Two things that *do* work and are worth not
second-guessing: `| tee` (an alias for `Tee-Object`, which is why the deploy
line is safe, and why its log is **UTF-16** — `tr -d '\000'` before
grepping), and `&&` **inside a quoted `ssh` argument**, because that is bash
on the Pi parsing it, not PowerShell:

```bash
ssh lanna-pi-mesh "cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh --ref <sha>"
```

**`ssh host 'sudo …'` cannot prompt for a password.** No TTY, so it dies with
`sudo: a terminal is required to read the password`. Use `ssh -t` for anything
that needs a password — and check first whether it needs one at all.

**The Pi's passwordless sudo is four commands, nothing else:**
`systemctl restart lanna-care`, `systemctl restart lanna-care-test`, and
`is-active --quiet` for both. Everything else needs Lutan at a terminal. A
normal deploy needs nothing more, because both clones are owned by `lutan` — if a
deploy suddenly wants a password, something has become root-owned and *that* is
the fault to fix.

**Ask `/api/version`, never `/api/releases/current`, for what an environment is
running.** `/api/releases/current` is bundled into the Worker and answers from
it, so it reports the Worker's version whatever the Pi is serving — on `0.15.0`
that showed test as updated for forty minutes while it served the previous
build. `/api/version` is answered by the app (`src/app/api/version/route.ts`,
PR #290, there since `0.14.0`) and returns the version **and the commit sha**,
so it can be compared against `main` rather than believed. Side by side on
production, moments apart:

```
/api/version            x-lanna-served-by: pi       {"version":"0.16.0","sha":"4a626930869db06d482c747a29fa257f4a823d63"}
/api/releases/current   x-lanna-served-by: worker   {"version":"0.16.0"}
```

The endpoint existed through two releases that were checked the wrong way, and
through the first draft of this document, which named the trap without naming
the remedy. Check `x-lanna-served-by` on whatever you ask.

**A git-updated clone is not a deployed clone.** `deploy-pi.sh` fetches before it
builds, so a run that fails partway leaves the clone's source at the new SHA with
the old build still being served. `git log -1` alone will tell you it is updated
when it is not — check the service and the served version too.

**Never run `setup-test.sh` (or `setup.sh`) with `sudo`.** They use `sudo` only
for their own systemd lines. Running the whole script as root makes root the
owner of `node_modules`, `.next`, `next-env.d.ts` and `.env.production.local` —
57,249 paths in the `0.15.0` case — and every later deploy fails with `EACCES`.
Recovery is an interactive `sudo chown -R lutan:lutan <clone>`; the husk cannot
even be deleted without root, because the directories holding it are root's.
A root-owned *file* can be moved aside without sudo (that needs write on the
parent directory, not the file) but a root-owned *directory tree* cannot.

**A production release goes to test as well, from the same commit.** Test drifting
*behind* production makes it useless as a pre-production check. Test being ahead
between releases is fine.

**ONE COMMAND AT A TIME. This is the only fault that has cost Lutan time in two
consecutive releases, and both halves of it came from trying to save ten minutes.**
Added 2026-10-28, after he said *"this is two releases in a row now."* The rule, in
three clauses:

1. **Never run anything of yours against shared state while a command of his is in
   flight.** On `0.40.9` the test deploy was started in the main checkout while his
   production deploy was building there. Both write one `.open-next`: his died
   `ENOTEMPTY, Directory not empty: .open-next` at `initOutputDir`, mine died
   `ENOENT … pages-turbo.runtime.prod.js`. Nothing was damaged — it is gitignored
   build output — but it cost a wasted ten-minute deploy. Recovery: confirm no build
   process holds it (`wmic process where "name='node.exe'" get CommandLine`), delete
   `.open-next`, run **one** build.
2. **Hand over ONE command, never two.** On `0.40.10` the migration and the deploy
   were given in the same message, in two code blocks, and the deploy was run first.
   The guard refused it correctly — *"production is missing 1 migration(s) this commit
   carries"* — but it cost a round trip. **A command in a code block gets run**, which
   is the standing *never show commands early* rule; describe the next step in words
   and give its command only when the previous one has reported.
3. **The next command only after the previous one reports.** Not "while it finishes".

**Deploy test AFTER production, not alongside it.** The ten minutes saved by
parallelising is the whole of what both failures bought.

**Two builds in one worktree collide.** Never run `gates.mjs` twice at once in the
same checkout; a build that fails in seconds rather than minutes is contention
until proven otherwise. A build that *passes* in seconds is usually a warm
Turbopack cache from an earlier run of the same tree — still check each gate's
own exit code rather than assuming either way.

**A Pi deploy cannot change a security header, and test will lie to you about it
in the window between the two deploys.** On `0.21.0` the Pi test build finished
first, so `test.lannacare.org` reported `0.21.0` **and was still sending
`content-security-policy-report-only`**, because the test Worker deploy was still
running. Checking the policy at that moment would have reported "report-only,
nothing to see" and passed the gate having verified nothing at all.

The same two-endpoint check this document already prescribes for *versions* is
the check for *headers*: `/api/version` is answered by the app (the Pi) and
`/api/releases/current` from the Worker bundle. When they disagree, the Worker is
behind, and **any header you read is the old one**. Verify a header change only
once both report the release.

**Read an exit code from the script, never through a pipe.** `release-prs.mjs`
exited **1** naming a test plan that belonged to no PR in its list; run as
`… | tail` it reported **0**, and `0.21.0` was briefly recorded as eleven PRs
instead of twelve — the missing one had been **squash-merged**, so it had no
merge commit carrying its number. The same trap then caught `gates.mjs`, handed
back as "completed (exit code 0)" when that was `tail`'s status. Redirect to a
file and read `$?` from the command itself:

```bash
node scripts/release-prs.mjs <prev sha> HEAD > /tmp/out.txt 2>&1; echo "exit: $?"
```

The test-plan template names this trap for `npm run build | tail`; it applies to
every script in this runbook, and `| tee` is the one safe exception because it
passes the status through.

**`main` moves under you during a release.** On `0.21.0` it moved 24 commits —
including a large feature — between the deploy and the record being written. So:
pin both Pi builds with `--ref <release sha>` rather than letting them fetch
`main`'s tip, re-check `git status -sb` against `origin/main` immediately before
handing the deploy over, and **diff a branch against its merge-base, not against
`origin/main`**. Comparing a two-file docs branch against a moved `origin/main`
produced a thirty-file diff of someone else's feature and made it look as though
the branch had deleted half the app.

**Write a security checklist against what the *browser* fetches.**
`csp-enforce`'s manual list named the Management dashboard visitor count as a CSP
risk. It is not one and could not be: that figure is fetched **server-side** from
Cloudflare's GraphQL API, and CSP governs only what the browser loads. It also
has never shown a number, because `CLOUDFLARE_ANALYTICS_TOKEN` and
`CLOUDFLARE_ZONE_ID` are unset. The row cost Lutan's attention at the one moment
the release was waiting on him.

**When `main` moves mid-release, read what is deploying — do not reason about
it.** Added after `0.38.1`, where this was the release's only avoidable cost. A
docs-only commit (#787, the planner's handover) merged nine minutes after the
cut. The release manager inferred that Lutan's Worker deploy would therefore
build from the new tip and break the "all four builds from one SHA" property, and
rebuilt both Pis to the new SHA to match. **His deploy had already started, from
the original release SHA, and said so in its first lines** — in the log he was
`tee`-ing into the checkout:

```
deploy: production → Supabase project dbkodyyxxhtygxcxmfcu (1de7bdb4)
```

So the Pis were moved away from what was shipping and had to be moved back, which
left Cloudflare holding the intermediate build's HTML. `check-assets` caught it
from `deploy-pi.sh`'s exit trap:

```
check-assets: FAILED — the served stylesheet is not the one just built.
  This is what a poisoned Cloudflare cache looks like: the app renders with no styling.
```

**Doing nothing would have been correct** — all four builds were already on one
SHA. So: **the pin for a Pi build is the shipped SHA, never `main`'s tip**, and
when `main` moves, one `grep` of the deploy log settles it. If you do rebuild a Pi
after the edge has seen another build, **purge before you believe the site**, then
re-run `check-assets.mjs` on the Pi. And **believe a red `check-assets`**: it was
right and the session was wrong, on a release that shipped a change to that very
script.

### Check the code is identical, not that the SHAs match

**Lutan's decision, 2026-10-24: "Check for identical code only."** This replaces the
"all four builds from one SHA" property, which is **retired** — stop reporting it and
stop carrying its counter.

Why it was retired: on `0.40.0` the four builds came from **three** SHAs, and not one
difference was application code. A backlog grooming merged between the cut and the
Worker deploy; a planner handover merged between the Worker deploy and the Pi build.
Each Pi build checks out the current tip, so it cannot help picking up whatever landed.
**The property therefore measured how quiet other sessions happened to be, which a
release manager cannot control, and `deploy.mjs` takes no `--ref` to pin against.**

**What to assert instead**, for each pair of SHAs the release actually built from:

```bash
git diff --name-only <tested sha>..<deployed sha> | grep -E '^(src/|worker/|public/|next\.config\.|open-next\.config\.|wrangler\.jsonc$|package(-lock)?\.json$|postcss\.config\.|tsconfig[^/]*\.json$|scripts/pi/|scripts/lib/[^/]+$|scripts/(deploy|apply-migrations|actions-key|build-content)\.mjs$)'
```

This is an **allow-list of what is built or run at deploy**, and it is the authoritative form
(`docs/decisions/2026-11-04-release-check-false-positives.md`). **Empty output means the served
application code is identical**, and the release is sound however many SHAs appear in
`/api/version`. **Any line means stop** — something that is built or run at deploy is in one
build and not another, which is untested code on a production box, and that is a real finding
rather than a counter. The instruction is unchanged; what changed is which lines reach it.
It used to be `grep -vE '^(docs/|\.claude/)'`, so repo tooling (`.github/`, `.githooks/`,
`README.md`, most of `scripts/`) read as application code and would halt a sound release,
as it did on `0.42.0`.

**An allow-list's failure mode is the other way round, so close it by reading.** Run the same
diff with `grep -vE` and the same pattern and **read what it prints**. If any of those files is
imported by the build or run during a deploy, add it to the list in the same change.
`scripts/pi/` and `scripts/lib/*` are listed because they run on the Pi and in `deploy.mjs`; the
`scripts/lib/backlog-page/` subdirectory is not, because only the backlog page reads it.

Two things this gets right that SHA-equality did not. It **stays quiet when only
documents differ**, which is the common case and never mattered. And it **fails when
code differs**, which is the case that always mattered and which SHA-equality caught
only by also crying wolf. Record the SHAs and the diff result in the release record,
not a streak.

**It does not license rebuilding a Pi to chase a SHA.** The trap above stands: when
`main` moves, read what is deploying. If the diff is clean, there is nothing to do.

**THE PRODUCTION PURGE NO LONGER COVERS TEST; `--env test` DOES, SINCE 2026-11-09.** `#pz3tk` made
`--env test` read the `lannacare.org` zone's credentials from `.env.deploy.uat` and re-check both
`test.` and `uat.`; measured that day: both stylesheets `HTTP 200, 99839 bytes (CF MISS)` after the purge,
and `check-assets.mjs` on both Pi clones *identical to the build*. **SUPERSEDED 2026-11-09, the trap as it
stood:** **THE PRODUCTION PURGE NO LONGER COVERS TEST. Nothing purges test.** Corrected
2026-11-08 during `0.43.6`; this paragraph asserted the opposite for two releases.

Until the 2026-11-06 cutover production and test were one Cloudflare zone, so
`purge-cache.mjs --env production` genuinely cleared both and `--env test`
refusing was harmless. **Production now has its own zone**, and the script reads
`CLOUDFLARE_ZONE_ID_LANNACAREFORANIMALS` for production and `CLOUDFLARE_ZONE_ID`
for everything else. Measured with `--dry-run`, which sends nothing:

```
--env production --dry-run   would purge everything for lannacareforanimals.org (zone 323637bc…)
--env test --dry-run         CLOUDFLARE_ZONE_ID and CLOUDFLARE_PURGE_TOKEN missing from .env.local.
```

So `--env test` still **refuses**, but the reason it did not matter has gone: it
looks for those two values in `.env.local` while they live in
`.env.deploy.production`. **Fixing it is one value in one file**, and until then
test's edge is purged by nothing.

**`--env uat` refused for a different reason until 2026-11-09, and now works.**
`.env.deploy.uat` carried `CLOUDFLARE_ZONE_ID` (the right zone —
`lannacare.org` serves both `test.` and `uat.`) but no `CLOUDFLARE_PURGE_TOKEN`, so
the script named exactly what to create and stopped. It now holds one, scoped to Cache
Purge on that zone and nothing else — **not** production's, which can reach both zones.
**A second thing was wrong here
and is now fixed:** `--env uat` purged the host `lannacare.org`, which since
2026-11-08 is a 301 to production — it would have purged a redirect, reported
success, and left UAT's own cache standing. It now purges `uat.lannacare.org`.

**Why it has not yet produced a visible fault — which is also what the exposure
actually is:** every build names its assets by content hash, so a new build's
stylesheet has a name the edge has never cached. On `0.43.6` the after-checks read
production `HIT` and test `MISS`, both *identical to the build*. The risk is
**stale HTML pointing at an old asset name**, which is the shape that renders the
app unstyled. **So always re-run the test asset check**
(`node scripts/pi/check-assets.mjs --url https://test.lannacare.org/` on the test
clone) and believe a red one; never reason that production's purge covered it.

**A Worker deploy goes SILENT for about six minutes on `Building server function:
default...`, and it is not a stall.** Promoted here 2026-11-08; `0.43.5` met it,
recorded it and carried it in its handover rather than fixing it at source.
OpenNext's esbuild stage prints nothing while it works,
which looks exactly like a hung build — on `0.43.5` it survived two long terminal
reads with no output.

**Measure it instead of killing it, and give the measurement a wide enough
window.** `0.43.5`'s handover said `find .open-next -type f -newermt '-20 seconds'
| wc -l`, which returned 63 there; on `0.43.6` the same command returned **`0` on a
perfectly healthy build**, because the stage writes in bursts and 20 seconds lands
in a gap. Use two or three minutes, or read the newest file's age:

```bash
for w in 60 180 600; do printf "%-6s " "${w}s:"; find .open-next -type f -newermt "-$w seconds" | wc -l; done
find .open-next -type f -printf '%T@ %p\n' | sort -rn | head -1   # newest file, epoch seconds
```

On `0.43.6` that read `60s: 0 / 180s: 15 / 600s: 213`, newest file 64 seconds old —
alive, settled in seconds.

**WATCH THE DIRECTORY THE CURRENT STAGE ACTUALLY WRITES, or you will read a
healthy build as a stall.** `.open-next` is only written during the OpenNext
stages. While the deploy is still in `next build` — up to and including
`Finalizing page optimization …` — the writes go to **`.next`**, and `.open-next`
can sit untouched for ten minutes while everything is fine. Measured on `0.43.6`'s
test deploy: `.open-next` showed **2 files in 600 seconds** while `.next` showed
**26 in the last 60**, newest 5 seconds old. Read the banner to see which stage you
are in, then point `find` at the matching directory.

**And never pipe a deploy through `tail`.** It buffers until the process exits and
discards the head of the log, which is where every line worth reading is. `0.38.2`
and `0.43.5` each lost test's `strip-baked-env` count that way, and `0.43.5`'s
record had to say the count was never read. `tee` passes the status through and
keeps everything.

**`gh pr merge` printing nothing at all is neither success nor refusal.**
`0.38.1`'s cut merged with no output whatsoever. **Always re-read the state** —
`gh pr view <n> --json state,mergedAt` — which is the same rule the 502 trap
above gives, for a case that looks nothing like a 502.

**An absence-check needs a presence-check beside it.** On a minor release the mail
check is that `majorReleasesSince("<previous>")` returns nothing — which an
always-empty function would also satisfy. Assert the emptiness *and*, in the same
run, that the function still finds the previous major when asked from further
back, and print both. `0.38.1` paired `majorReleasesSince("0.38.0") → []` with
`majorReleasesSince("0.37.2") → ["0.38.0"]`.

**`git checkout main` in a second worktree is refused** (`'main' is already used
by worktree at …`), because the main checkout holds it. To reuse the cut's
worktree for the record — which rule 2 of the paperwork budget requires — run
`git fetch` and then `git checkout -b claude/record-<version> origin/main` there.
(This said `git reset --hard origin/main`, which the auto-mode classifier refuses;
six handover editions named it before `0.40.12` corrected it.) **Check the worktree
still exists first:** on `0.40.12` another session's clean-up removed it minutes after
the cut merged, since its branch was by then fully merged and its folder free.

**A predicted `-- consumer:` warning that does not appear is fine.** It means the
declared consumer file is unchanged since the live release, so its reader was
already live and the schema landed under code that already reads it — the safest
order there is. One `git diff --stat <previous release SHA>..HEAD -- <the file>`
proves it. **Over-predicting warnings is free; the point is that none surprises
you.**

### Which shelter holds the environment's Google flag (after the apply, every database)

```bash
node scripts/check-production.mjs env-google-holder
node scripts/check-production.mjs env-google-holder --env uat
node scripts/check-production.mjs env-google-holder --env test
```

Read-only. Correct answer: `Exactly one holder: <key> ("<name>")`, naming the shelter that is meant to use that environment's Google settings. `NO shelter holds the flag` is a stop: Drive and Calendar stop resolving with no error and no log. More than one holder means the unique index is missing; do not deploy (`docs/decisions/2026-12-02-env-google-holder-readback.md`).
