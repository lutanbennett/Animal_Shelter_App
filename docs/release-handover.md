# Release handover — after 0.52.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-02-0-52-0.md` is what actually happened; this is the delta
since the `0.51.0` edition, for whoever runs the next one.

## 1. THE PROGRESS-REPORTING FIX WORKS, AND IT IS STILL NOT IN THE RUNBOOK

`0.51.0` nearly died of silence — Lutan asked four times whether the session was alive and
interrupted the test Worker deploy mid-build. **This release posted a line before every step over a
minute, and he asked nothing. Not once.** So keep doing it, and the two waits worth naming before
they start are unchanged:

- **The production Worker build sits on `Building server function: default…` for about five minutes
  with no output**, then `Bundling the OpenNext server…` for several more. Total about fourteen
  minutes. **Not a hang.** Say so before it starts.
- **CI is about 4m30s.** `gh run watch <id> --compact --interval 20` is one foreground command that
  returns when it finishes, which beats polling. It read **19 green checks** this release.

**The runbook line is now owed for the SECOND edition running.** `0.51.0`'s handover put it in its
section 8 ("for the planner, not for the next release"), and nobody has written it. It is three
lines in `docs/release-procedure.md` — *report progress; name the fourteen-minute production build;
`tr -d '\0'` the UTF-16 log* — and until it is there, every release manager rediscovers it from a
handover that will eventually be rewritten past it. **Next `/plan-day` should just do it.**

Lutan's own deploy log is still readable while he runs it: `.local/deploy-<version>.log`, **UTF-16**
(PowerShell's `tee`), so `tr -d '\0' < .local/deploy-0.52.0.log | tail -5`.

## 2. THE RELEASE AUDIT FOUND A NEW HIGH ADVISORY, AND THE REGISTER IS NOW THE NORMAL PATH

`npm run audit:prod` exited 1 on **GHSA-37g9-w4hg-h9qr, `ws`, high** (memory exhaustion via
unbounded automatic pong responses, `ws@8.21.0`). Assessed as not reachable, recorded in
`docs/decisions/2026-12-02-ws-pong-dos-advisory-not-reachable.md`, and **registered** with checkable
patterns. `ws` comes only via `@opennextjs/cloudflare > wrangler > miniflare`, the **local** Workers
simulator; nothing deployed loads it.

**Three things to carry forward:**

- **Expect this every release or two.** Two releases running have met a brand-new advisory on a
  package that merged weeks ago (`cross-spawn` on 2026-12-01, `ws` here), because the PR `audit` job
  only runs on a PR that touches the dependency files. **The release is where it surfaces. Budget
  ten minutes for one.**
- **Read `fixAvailable` before you reach for a fix.** npm offered `wrangler@3.107.3` — a major
  **downgrade** of the entire Cloudflare deploy chain, on the morning of a release. `CLAUDE.md`
  forbids it by name. The register exists for exactly this case.
- **`#wsovr` is the real fix and it has a deadline.** An `overrides` bump to `ws ^8.23.0`, then
  delete the register entry in the same PR and move it to `resolved`. **The entry expires on
  `reviewBy` 2027-03-02**, after which `audit:register` fails until a person re-reads it.

## 3. THE `1 stale` CATALOGUE READING IS NOT A ONE-OFF — IT IS WHAT A PENDING MIGRATION LOOKS LIKE

`0.51.0` met it as a missing **table** (`trial_sample_rows`, `0452`). This release met it as a
missing **function** (`product_admin_clear_shelter_google`, `0457`): production and UAT both read
`0 flagged, 18 allowed by name, 1 stale`, exit 1 under `--strict`, while **dev — where `0457` was
already applied — read `0 stale` on the same catalogue.**

**The general rule, which is the reusable part:** any pending migration that creates an object
**named in `scripts/lib/tenancy-catalogue.mjs`'s allow-list** reads as `1 stale` on every
environment that has yet to apply it. **Compare against dev before calling it a finding**, and
**write the expected after-reading into the cut's plan before the apply** — this release predicted
`0 flagged, 18 allowed by name, 0 stale` and got exactly that on all three, so the after-reading
confirmed a prediction instead of needing an explanation. Cheaper than diagnosing it twice.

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

## 5. `deploy.mjs --plan` TELLS YOU TEST WOULD MAIL. IT CANNOT.

`--plan --env test` prints *"mail: a major release new to this environment would be mailed to the
admins."* **On a major release that reads as a live hazard, and it is false:** test has
`RELEASE_MAIL_ENV: ""` **and no `RELEASE_MAIL` binding at all** (only `STATUS_ALERT_MAIL`), so it
cannot send release mail. Read `wrangler.jsonc` rather than the plan line — one `node -e` over
`env.*.vars` and `env.*.send_email` settles it in seconds.

`--no-mail` was passed on the test deploy anyway, which costs nothing and makes the intent readable;
the runbook's test command does not include it, so a log comparison will show that difference.
**The plan line's wording is the fault**, and it is worth fixing at source: one sentence that names
the environment's own `RELEASE_MAIL_ENV` and binding instead of speaking generally.

## 6. WHAT IS STILL SETTLED, SO DO NOT CARRY IT FORWARD

- **A major release mails ONE person.** Measured again. Say so plainly when the email question comes
  up, and **do not offer *"major or minor"* as words** — ask whether the release should email him.
- **Production authenticates with the scoped API token from `.env.deploy.production`**, read from the
  deploy's own `deploy: wrangler auth:` line, so the `Authentication error [code: 10000]` mid-upload
  failure **cannot happen on production**. Do not offer `wrangler login`. **Test now has its own
  token file too** (`.env.deploy.test`), so the same holds there and `0.47.10`'s harder failure
  cannot recur either.
- **UAT restarts its own Pi service.** Fifth release running.
- **`0458`-shaped dry-run failures are EXPECTED.** A file that alters an object an earlier *pending*
  file creates fails `--dry-run` and applies cleanly, because the dry-run rolls each file back while
  a real apply commits each one. `apply-migrations.mjs` prints *"NOT a fault … expected to apply"*
  itself. Read its own words before treating a red dry-run as a stop.
- **`#cjpzn` stays closed:** `purge-cache.mjs --env production` purges both zones and exits 0. There
  is no manual purge step.
- **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN` IS DONE** — `0.51.0`'s handover listed it as outstanding, and
  `check-credential-expiry.mjs` now reads it `active no expiry` in **all three** environment files.
  **Tick it if you find it open**, and note that `shelter-address-no-deploy`'s pending item is now
  pressable rather than blocked.
- **23 stripped env vars on all three Workers**, unchanged since `0.49.1`.

## 7. OUTSTANDING, AND ALL OF IT IS LUTAN'S

Not blockers, and not work the next release manager can do.

1. **`STATUS_READ_TOKEN` on the production Worker.** Still **four PRs' visible effect waits on it** —
   the UPS alert mail, the Drive-mirror alerts, the platform/shelter mail split and the Pi feed
   proof. Each wrote its release note `n/a` for that reason, so nothing is over-promised. **Still the
   single highest-value value he could set**, two editions running.
2. **Thirty-two release notes have never been read on a rendered `/releases` page** — `0.50.0`'s
   eight, `0.51.0`'s fourteen and now `0.52.0`'s ten. **One sitting closes all three**, as Admin and
   as an ordinary login, since most are `admin: true`. The oldest gap in the pile and the cheapest to
   close.
3. **The four System status tiles added at `0.51.0` have still not been seen on production** by
   anyone.
4. **The production public site is still locked to visitors** (`#pl7aq`), and **Cooper's photograph
   is uploaded on test but not production** (`#cprdr` is ticked for the *test* fault, which turned
   out to be the section's search switch and not a Cooper fault). Two plans wait on these.
5. **The Azure registration** behind the hidden Microsoft sign-in button.

## 8. For the planner, not for the next release

Owed, and **not** in any release — a release ships what is already on `main`:

- **The runbook progress line** (section 1), now two editions overdue.
- **`#wsovr`**, the `ws` `overrides` bump (section 2), which also deletes a register entry.
- **`deploy.mjs --plan`'s mail wording** (section 5).
- **Dev's sign-in redirect allow-list still carries `https://cooperjaidee.org/auth/callback` and
  `https://lannacare.org/auth/callback`** — production addresses on the dev project.
  `check-deployed-hosts.mjs` exits 0 because it checks that every deployed address *has* an entry,
  not that no extra one exists; `site_url` was corrected at `0.51.0` (`#dvsit`) and the extra entries
  were not. Small, and worth tidying while someone is in that dashboard.
- **No trial shelter exists on production**, so the whole trial-sandpit set is still unexercised
  there.
