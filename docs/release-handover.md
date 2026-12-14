# Release handover — after 0.57.2

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-14-0-57-2.md` is what actually happened; this is the delta since the `0.57.1`
edition, and where the record already says something this cites it.

**`0.57.2` was a MINOR release that MAILED NOBODY**, on *"Do a minor release, no email take not of gaps
in test"* and then *"Recut from scratch, I want this all clean"*. **The second release of the same day.
4 PRs, ONE note, NO migration anywhere, and it cost him ONE touch.**

## 1. AN EMPTY `unreleased` IS NOT PROOF THAT NOTHING SHIPPED — THIS CUT WROTE ITS OWN NOTE

`unreleased` was `[]` and a note was owed anyway. **Three independent things said so and they agreed**,
which is the pattern to copy rather than deciding it from one reading:

1. **The PR's own plan** answered `n/a: Worker code not yet deployed…` — **and this release was that
   deploy**, so the reason died with it (the release-note truth rule's own shape).
2. **`check-test-plan.mjs` prompted for it unasked**, naming the two dictionaries and `worker/index.mjs`.
3. **The wording on a product-administrator screen really changed**, read in the commit's diff.

**One note closed TWO plans**, `uat-refresh-cron-wire` and `uat-refresh-app`, the second because its
*"until the UAT key is set and production is deployed"* had both halves close here — Lutan set the key by
hand that morning (24 secrets, against 23 at `0.57.1`) and this was the deploy.

- **A cut that adds a note needs `--verify --base <built base>`**: `origin/main`'s `releases.ts` plus
  exactly that note. Without it two assertions fail on a count that is correct.
- **Write the note for what a reader can now DO, not for what has been proved.** The refresh has still
  never run; `#uatrf` t3/t10 is that evidence and t12's press is his.
- **A release can be entirely `platform: true`** — this one is the first. `/releases` then shows a shelter
  user nothing, which is correct.

## 2. A PRODUCTION PURGE EXITS 1 WHEN THE RELEASE ADDS A HOST TO A PRODUCTION ROUTE

**The clean finding of this release, predicted before the press and confirmed twice.** #2391 added
`tg.<PLATFORM_HOST>` to the routes and to the purge's host list. `purge-cache.mjs --env production`
**purged both zones successfully and still exited 1**, on one line:

```
purge-cache: could not re-check tg.cooperjaidee.org after the purge: fetch failed
```

**Because his deploy is deliberately last, the host does not exist when the purge runs.** On test and UAT
the same hosts were fine — those Workers are deployed first. **After his deploy the same command exits 0**
and reports *no stylesheet found … (gated page?)*, right for a host whose `/` is a 404.

- **Tell him before he presses**, so a red exit does not read as a failure of his deploy.
- **Re-run the purge after the production deploy** on any release that adds a production host.
- **Both production zones otherwise purge with no hand step, ninth release running.**

## 3. A RE-CUT COSTS TIME, NOT CORRECTNESS — AND SAY SO BEFORE RE-CUTTING

He asked to pause and re-cut because he understood a backlog item had landed after the first cut. **It had
not: it was two merges BELOW the tip both cuts came from**, measured with
`git merge-base --is-ancestor 044077582 e8a593f5e` and again inside the discarded worktree. He was told
that, chose to re-cut anyway, and that is his call recorded rather than a misunderstanding left standing.

- **Measure the premise and state it in one line, then do what he asks.** Twenty-five minutes of install,
  gates and checks bought a history with one cut in it.
- **Disclose a `--force`.** Removing the discarded worktree needed `worktree.mjs done --force`, because its
  branch carried the discarded cut commit. The PR was closed first, with a comment saying why.
- **Nothing carried over**: new worktree, own `npm ci`, whole pre-flight re-run, gates and all 17
  assertions re-run.

## 4. THE CLONES' STYLESHEETS DIFFER AGAIN, AND THAT IS THE NORMAL STATE

Production built `2n1apzvkfhugl.css` (100,139 bytes); test and UAT built `2ozl4nl8hr9rs.css` (100,097) —
different name *and* size from one commit. **All three read *identical to the build* for their own clone,
which is the only comparison that means anything.** `0.55.2` says the clones are normally different; the
three releases where they matched were the anomaly. **Do not chase this as a fault.**

## 5. TEST GAPS: ONE THAT MATTERS, AND IT IS WAITING ON A PRESS

`check-test-plan.mjs --base 7de6401cc` **exit 0**, four plans changed, five items awaiting a person.

- **`#uatrf` t3, t10 and t12 — the first real UAT refresh.** The Worker now carries the call and the
  secret is present, so a press should work; **nothing has ever run**, so there is no evidence yet.
- **An end-to-end test failed once under load** (`scripts/pi/ups-shutdown.e2e.test.mjs`, `'' !== 'ordered'`)
  in the discarded cut, and has passed **three consecutive suites** plus a solo run since. **A test that
  fails under load is indistinguishable from a real one** — worth an item, not a release decision.
- **Thai: the one note discloses unchecked Thai.** Seventh release.
- **`#rmaud` t10 cannot be closed by a release that sends nothing** — two releases have now published or
  carried logo work and neither mailed.
- **`tag-host-route`'s `n/a` stays honest and was not ticked**: the hosts answer, but no tag has been
  printed on them.

## 6. SMALL THINGS WORTH ONE LINE EACH

- **`tg.` is live on all three environments** as a custom domain, created by the deploys themselves, and
  answers 404 at `/` where production's did not resolve that morning. `#tgdom` moved without anyone's hands.
- **No `wrangler.jsonc` var changed** (#2391 changes **routes**, not vars), so nothing went live at a Pi build.
- **No `DNS-RETRY` in any of the four deploy logs.** `strip-baked-env` removed **23** on all four.
- **`sync-home-icons.mjs --env production`** — 624 images, 600 unchanged, **24 updated**, 0 created.
- **The Release tile goes green again with this deploy**, after the hand-set secret's untagged version
  (`c98f4b4a`, source *Secret Change*) left it amber — see `0.57.1`'s handover §1.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` / `cdeca9cbc4de`),
  unchanged; compare **within** an environment only.
- **All three databases read 540 applied / 0 pending** and nothing was applied — **the first release in
  some time with no migration at all**, so no dry-run, no before-picture, no ordering hazard.
- **`--secrets` is still NOT used on production**, and `0.57.1`'s handover §1 is still the reason: it exits
  2 without `--allow-dev-fallthrough` and would push the two auth-mail secrets production deliberately
  lacks. **24 secrets before and after this deploy.**
- **Asking the Backlog session to hold its merges works, second release running**, and is what makes the
  *`main` did not move* claim checkable. Tell it when it may resume.
- **`audit:prod` unchanged at 7 vulnerabilities (3 moderate, 4 high)**; `audit:register` exits 0 on the
  registered `glob` advisory (**13th**).

## 8. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, FOR THE SEVENTH TIME

All six builds came from `84567ec8a`. **No pair of SHAs to diff, so the property is satisfied trivially.**
`0.54.2` is the last real pass. **Do not report these seven as evidence the check works.**

## 9. THE OLDEST GAPS

- **The `0.51.0` System status tiles are still unseen on production — FIFTEENTH release.**
- **The two auth-mail Worker secrets are still absent**, and they are *in* `.env.deploy.production`, so a
  future `--secrets` deploy pushes them whether or not anyone decided to. They gate `auth-mail-hook`,
  `reset-link-real-flow` and `#lnkbr`.
- **143 notes across sixteen releases have never been read on `/releases`.**
- **`terser`, fourth release unassessed**, and **`docs/release-procedure.md` still carries *"A major release
  currently mails ONE person"***, false since `#rmaud`, **third release named and not fixed**.
