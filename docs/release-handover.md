# Release handover — after 0.52.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-02-0-52-0.md` is what actually happened; this is the delta since the `0.51.0`
edition, for whoever runs the next one. Where the record already says something, this cites it.

## 1. THE PROGRESS-REPORTING FIX WORKS, AND ITS RUNBOOK LINE IS NOW TWO EDITIONS OVERDUE

`0.51.0` nearly died of silence — Lutan asked four times whether the session was alive and
interrupted the test Worker deploy mid-build. **This release posted a line before every step over a
minute, and he asked nothing. Not once.** Keep doing it. The two waits worth naming before they
start:

- **The production Worker build sits on `Building server function: default…` for about five minutes
  with no output**, then bundles for several more. **Total about fourteen minutes. Not a hang.**
- **CI is about 4m30s.** `gh run watch <id> --compact --interval 20` is one foreground command that
  returns when it finishes. It read **19 green checks** this release.

**His deploy log is readable WHILE he runs it:** `.local/deploy-<version>.log`, **UTF-16**, so
`tr -d '\0' < .local/deploy-0.52.0.log | tail -5`. **PowerShell's `tee` writes through; it does not
buffer to the end.** This session told him it would look empty for fourteen minutes and the file was
there two minutes in — so you can follow his deploy without touching anything, which is how the
five-minute silence gets confirmed as progress instead of guessed at.

**The runbook line itself is still unwritten**, two editions running: three lines in
`docs/release-procedure.md` — report progress; name the fourteen-minute build; `tr -d '\0'` the log.
**Next `/plan-day` should just do it.**

## 2. EXPECT A BRAND-NEW ADVISORY EVERY RELEASE OR TWO, AND REGISTER IT RATHER THAN FIXING IT BLIND

`npm run audit:prod` exited 1 on **GHSA-37g9-w4hg-h9qr, `ws`, high**, which no PR in the release
brought in — the advisory is simply newer than the lockfile, the same shape as `cross-spawn` the day
before. Assessed as unreachable and registered; the reasoning is in the record and in
`docs/decisions/2026-12-02-ws-pong-dos-advisory-not-reachable.md`.

- **Two releases running have met one. Budget ten minutes**, because the PR `audit` job only runs on
  a PR that touches the dependency files, so **the release is where these surface.**
- **Read `fixAvailable` before reaching for a fix.** npm offered `wrangler@3.107.3` — a major
  **downgrade** of the whole Cloudflare deploy chain, on the morning of a release. `CLAUDE.md`
  forbids it by name. **The register exists for exactly this case.**
- **`#wsovr` is the real fix and it has a deadline:** an `overrides` bump to `ws ^8.23.0`, deleting
  the register entry in the same PR. **The entry expires on `reviewBy` 2027-03-02**, after which
  `audit:register` fails until a person re-reads it.

## 3. `1 stale` IN THE TENANCY CATALOGUE IS WHAT A PENDING MIGRATION LOOKS LIKE

`0.51.0` met it as a missing table; this release met it as a missing **function**. **The general
rule:** any pending migration that creates an object **named in
`scripts/lib/tenancy-catalogue.mjs`'s allow-list** reads as `1 stale` on every environment that has
yet to apply it. **Compare against dev before calling it a finding** — dev, where the migration was
already applied, read `0 stale` on the same catalogue.

**Then write the expected after-reading into the cut's plan before the apply.** This release
predicted `0 flagged, 18 allowed by name, 0 stale` and got exactly that on all three, so the
after-reading **confirmed a prediction instead of needing an explanation.** Cheaper than diagnosing
it twice.

## 4. A NOTE IS OWED BY THE NEXT RELEASE, AND HERE IT IS SO NOBODY RE-DERIVES IT

**`backup-tile-truth` (#1975) is HALF closed and its note is yours.** It waits on *the next
production Pi release* **and** *the first 03:00 run after it*. `0.52.0` was that Pi release, but
`checkBackup` in `src/lib/status/health.ts` falls back to Drive while no status file exists, and the
backup job writes that file at 03:00 — so an Admin saw no change on the day. **By the time you read
this the 03:00 run has happened:** confirm the Daily backup tile on production shows the newest dump
and its "N kept" figure against `~/backups/backup.log` on the Pi, then **publish the note**.

That is the *half a step closes* shape `0.51.0` met with #1944, now two releases running, so expect
it again: **decide which half landed, publish for that half, and say in the cut's commit which half
it covers.**

## 5. `main` WILL MOVE UNDER YOU MID-RELEASE, AND ONE DIFF SETTLES WHETHER IT MATTERS

The planner's handover PR merged **while the Pi builds were running**, so `main` moved one commit.
`deploy.mjs` **refuses production while the local checkout is behind**, so the pull is not optional —
but a pull mid-release is also how you ship a different commit than you tested.

```
git diff --stat <tested>..<new main> -- src/ worker/ public/ package.json \
    package-lock.json next.config.ts wrangler.jsonc supabase/
```

**Empty means nothing a deploy can bake has changed**, so nothing is rebuilt. It was empty here.
Two consequences before they alarm you:

- **The production Worker's log names the NEWER commit while all three Pis report the older one.**
  **Correct, not a mismatch:** the Pi serves every page and the Pi built the tested commit. Write
  both into the record with the diff beside them, or the next reader thinks it shipped twice.
- **Pull AFTER a build finishes, never during one** — all three Worker deploys and the pull share
  the one main checkout.

## 6. `deploy.mjs --plan` TELLS YOU TEST WOULD MAIL. IT CANNOT.

`--plan --env test` prints *"a major release new to this environment would be mailed to the admins."*
**On a major release that reads as a live hazard, and it is false:** test has `RELEASE_MAIL_ENV: ""`
**and no `RELEASE_MAIL` binding at all**. Read `wrangler.jsonc` rather than the plan line — one
`node -e` over `env.*.vars` and `env.*.send_email` settles it in seconds. `--no-mail` was passed on
test anyway, which costs nothing; the runbook's test command omits it, so a log comparison shows that
difference. **The wording is the fault**, and it is worth fixing at source.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **A major release mails ONE person.** Measured again. Say so plainly when the email question comes
  up, and **do not offer *"major or minor"* as words** — ask whether the release should email him.
- **Read the email; do not stop at `sent 1`.** `sent 1, skipped 2` only says the relay accepted one
  address. Check the `[Production]` tag, the sender name, the one recipient, and that every note is
  legible in the body. This release's arrived **twelve seconds** after the deployment was created.
- **The email's subject names the SHELTER, not the product, and that is deliberate.** Subject *Lanna
  Care release 0.52.0*, sender *CooperJaidee Production*: `src/lib/release-mail.ts` builds the
  subject from `names.shortName`. **Read the code before filing it as a rename leftover.**
- **Production authenticates with the scoped API token from `.env.deploy.production`**, so the
  `Authentication error [code: 10000]` mid-upload failure **cannot happen on production**. Do not
  offer `wrangler login`. Test has its own token file too.
- **UAT restarts its own Pi service.** Fifth release running.
- **`0458`-shaped dry-run failures are EXPECTED.** A file that alters an object an earlier *pending*
  file creates fails `--dry-run` and applies cleanly. `apply-migrations.mjs` prints *"NOT a fault …
  expected to apply"* itself. **Read its own words before treating a red dry-run as a stop.**
- **`#cjpzn` stays closed:** `purge-cache.mjs --env production` purges both zones and exits 0.
- **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN` IS DONE** in all three environment files. **Tick it if you
  find it open.**
- **23 stripped env vars on all three Workers**, unchanged since `0.49.1`.

## 8. OUTSTANDING, AND ALL OF IT IS LUTAN'S HANDS

Not blockers, and not work the next release manager can do.

1. **`STATUS_READ_TOKEN` on the production Worker.** **Four PRs' visible effect still waits on it** —
   the UPS alert mail, the Drive-mirror alerts, the platform/shelter mail split and the Pi feed
   proof. Each wrote its note `n/a` for that reason, so nothing is over-promised. **Still the single
   highest-value value he could set**, two editions running.
2. **Thirty-two release notes have never been read on a rendered `/releases` page** — `0.50.0`'s
   eight, `0.51.0`'s fourteen, now `0.52.0`'s ten. **One sitting closes all three**, as Admin and as
   an ordinary login, since most are `admin: true`. The oldest gap in the pile.
3. **The four System status tiles added at `0.51.0` have still not been seen on production.**
4. **The production public site is still locked to visitors** (`#pl7aq`), and **Cooper's photograph
   is uploaded on test but not production.** Two plans wait on these.
5. **The Azure registration** behind the hidden Microsoft sign-in button.

## 9. For the planner, not for the next release

Owed, and **not** in any release — a release ships what is already on `main`:

- **The runbook progress line** (section 1), two editions overdue.
- **`#wsovr`**, the `ws` `overrides` bump (section 2), which also deletes a register entry.
- **`deploy.mjs --plan`'s mail wording** (section 6).
- **Dev's sign-in redirect allow-list still carries `https://cooperjaidee.org/auth/callback` and
  `https://lannacare.org/auth/callback`** — production addresses on the dev project.
  `check-deployed-hosts.mjs` exits 0 because it checks that every deployed address *has* an entry,
  not that no extra one exists. Small, and worth tidying while someone is in that dashboard.
- **No trial shelter exists on production**, so the whole trial-sandpit set is still unexercised.
