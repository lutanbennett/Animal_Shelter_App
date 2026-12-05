# Release handover — after 0.53.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-05-0-53-1.md` is what actually happened; this is the delta since the `0.53.0`
edition, for whoever runs the next one. Where the record already says something, this cites it.

**`0.53.1` was a MINOR release that mailed nobody**, on Lutan's instruction *"Let's do a minor release
no email, take note of any test gaps"* — both halves of the one question the runbook reserves for him,
answered unprompted in his first message. **22 PRs, seven notes, six migrations, no email.**

**Read sections 2 and 3 first.** One is a check that went red for the first time ever; the other is a
cost of a no-mail release nobody had written down.

## 1. TWO PLANNER ITEMS FROM THE LAST EDITION ARE FIXED, BY STREAMS IN THIS RELEASE

Both sat on the last edition's *for the planner* list. The planner scheduled them, the streams built
them, the release shipped them — the loop working as intended.

- **`release-prs.mjs`'s branch-keyed undercount is FIXED** by **#2078** (keys by PR number, counts merge
  commits against first-parent). The last edition reported 41 against a true 42. **This release needed no
  correction** — 22, contiguous #2066–#2087 with no gap, which is the cheap check if you ever doubt it.
- **`#rbenv` is FIXED** by **#2077** — `release-procedure.md:804` now says **`.env.deploy.production`**
  and spells out *"that clone has no `.env.local`"*. Read the line, not the item. **Stop carrying it.**

## 2. A RELEASE-TIME CHECK WENT RED FOR THE FIRST TIME, AND THE BLOCKING CI JOB WILL NEVER CATCH IT

**`check-production.mjs translations-unlisted` exited 1 on production and test** — the first red on
this check since it was built (every record back to `0.47.10` says exit 0). Three Thai columns `0481`
added — `site_content.hero_eyebrow_th`, `hero_heading_th`, `hero_place_th` — are named by no
`translatable_labels` row and are not in `DELIBERATE`.

**Lutan was asked and chose to carry on and deploy.** Do not re-open it; what is owed is the fix, filed
in section 6. The reasoning, so the next manager can judge the next one of these:

- **It is a registration gap, not a broken feature, and that was MEASURED.** The three columns are
  written by `src/app/admin/website/actions.ts:244-248` (Website → Contact) and read on the home page
  via `pairedText`, so a person reaches them by the intended route. What they do not get is an automatic
  Thai draft — and the note promises hand-entry, so **no note is false.**
- **Holding would have protected nothing.** Migrations run before deploys, so `0481` was already on
  production when the check ran. Stopping a deploy does not un-create a column.
- **The remedy is code**, and a release does not write code (`0.41.1`).

**THE PART THAT MATTERS MORE THAN THE RED: the blocking CI job passed on the same gap, and
structurally always will.** Its scanner requires the **first** `add column` after `alter table` to be
the `_th` one. `0481` is a **multi-column** `alter table` whose first clause is `hero_eyebrow`, so the
match fails and **every `_th` column in that statement is invisible to the gate** — the file check
reported *34 Thai columns declared, all registered or named as deliberate* and exited 0.

- **This is exactly the hole the live half exists for**, and the live half worked. Its own decision file
  says it *"catches a column that arrived any other way"*.
- **It recurs for ANY multi-column `alter table` adding a `_th` column**, so do not read it as an `0481`
  problem.
- **So treat a green `translations-unlisted` CI job as weak evidence**, and keep running the live half at
  release time. It is the only half that can see this.

## 3. THE NOTES GAP WIDENED, AND IT SHOWS THE MAIL HAD BEEN DOING HALF THIS JOB

**Fifty-seven notes across six releases have never been read on the `/releases` page** (last reading
`0.49.3`). It was fifty across five.

**The last edition could say the gap was narrowing, because `0.53.0` read its own twelve in the
delivered email.** This release cannot: **a release that sends no mail has no second route to its own
notes**, so its seven are unread **anywhere** rather than merely unread on the page.

- **This is a consequence of his instruction, not a defect**, and he accepted the gaps by asking for
  them. It is written down because the mechanism was invisible: nobody had noticed the mail was standing
  in for the page.
- **What follows for the next release manager:** on a **minor** release, say plainly that the notes are
  unverified end to end, and do not repeat `0.53.0`'s *"narrowed to per-audience filtering"* line — that
  was true of a release that mailed.
- **One sitting at `/releases` still closes all six**, in four audiences this time: Admin, a login
  holding `website`, one holding `approve_product_translations`, and an ordinary login.

## 4. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **`--verify` needed NO built base, first time in seven releases**, because **this cut added no note**,
  so the plain command was right and `[7 vs 7]` is honest. **The warning still stands for next time**: it
  depends on whether the cut publishes an owed note, not on the runbook changing.
- **The dry-run fails on exactly one file when a pending migration builds on another, and the runner SAYS
  SO** — `0480`, `relation "public.document_uploads" does not exist`, then *"NOT a fault … expected to
  apply."* **Read that line.** And **work out WHICH files from what they reference, not from the shape of
  the release**: this cut first predicted three failures where one was real, pre-excusing a genuine
  failure in the other two. One grep per file settles it, and it was worth a second CI cycle.
- **`audit:prod` exits 1 and the release is still clean**, third release running. `audit:register` judges:
  exit 0, same one advisory (`glob`, `GHSA-5j98-mcp5-4vw2`), `ws` absent. **`audit` also ran for real on
  the cut PR and passed** in 10s, a cut always changing `package.json`.
- **No `wrangler.jsonc` var changed, FOURTH release running**: nothing went live at a Pi build, so
  `#flrwh`'s shape could not occur. Measured.
- **`check-deferred-notes.mjs` over-lists; still the right direction.** Five candidates, all answered,
  **two by measuring rather than reading the plan** (section 5). **Budget a real look each.**
- **A MINOR cut's mail absence is provable: an absence with a control.** `majorReleasesSince(previous)`
  empty **plus** an older major still found from further back — the absence alone would be satisfied by a
  function answering nothing. `deploy.mjs --plan` says it independently: *new since 0.53.0: none*.
- **The test plans and the gate both held, two releases running.** 22 plans, all with a `Result:` (18
  `pass`, 4 with accepted defects, none `fail`), no unfilled sign-off, no copies. **The gate did not
  change; the plans did** — which argues harder than ever against stricter `check-test-plan.mjs` (`#tpcpy`).
- **A SERIAL Pi build still got OOM-killed, which the runbook does not currently predict.** The test
  clone died with exit 137 **after** production's build had finished and been verified — not in
  parallel. Retried alone, it succeeded. **Read the failure rather than fearing it:** `.next.new` is
  discarded and `.next` untouched, so the clone kept serving the old version throughout. **The `du`
  comparison exonerated the cache** (no `.next/cache` on any clone); `free -h` read 1.9 GiB available
  with 5.3 GiB swap, against a build that `scripts/pi/setup.sh` step 2b records as peaking above 6 GB.
  **So budget a retry on the second and third Pi builds**, and read each one's closing lines.
- **A BACKGROUND COMMAND'S REPORTED EXIT CODE IS AS MASKABLE AS A PIPELINE'S.** A Pi build that failed
  with 137 was reported to me as `exit code 0`, because the command ended `; echo "exit=$?"` and the
  harness reports the last command's status. **Write the code into the log** —
  `… > log 2>&1; echo "EXIT=$?" >> log` — or read the log's own banner. Same family as the
  `npm run build | tail` trap the runbook already names, in a place it does not.

## 5. OUTSTANDING, AND ALL OF IT IS LUTAN'S HANDS

Not blockers, and not work the next release manager can do.

1. **`STATUS_READ_TOKEN` on the production Worker.** Four PRs' visible effect still waits on it, **five
   editions running.** Still the single highest-value value he could set.
2. **THE SEND EMAIL HOOK IS REGISTERED ON NEITHER PRODUCTION NOR UAT** — `hook_send_email_enabled =
   false` with no hook URI on both, **measured this release rather than taken from a plan.** Two releases
   of work (#2073, #2074) are code-only until it is registered, and both wrote their notes `n/a` naming
   it, so nothing is over-promised. **A dashboard registration plus two Worker secrets.**
3. **The `/releases` page, in four audiences** — 57 notes, six releases, none of this release's read in
   mail either (section 3). **One sitting.**
4. **Seven user-visible notes shipped and nobody has looked at any of them**: the shelter logo on public
   and sign-in pages; a real blood-work PDF through the new button; the floating button's card-filtering;
   the headline boxes in both languages; My shelters with no second sign-in; the console questions page.
   **The largest block of unlooked-at user-visible change in recent releases.**
5. **A Thai reader** on the new public-page labels. `public-pages-data-driven` says so in its own plan,
   and no Claude session can close it.
6. **The four System status tiles added at `0.51.0`**, still unseen, **fifth release running.**
7. **The seven cards added at `0.53.0`** on Settings → Who does what, and giving one to a role.
8. **The Daily backup tile.** `status.json` holds `result:"ok"`, `count:15`; nobody has seen the tile.
9. **No trial shelter on production** — three releases of trial work unexercised there, now including
   this release's Server Action host fix, which is why it published no note.
10. **A printed enclosure tag scanned with a real phone.**
11. **The Azure registration** behind the hidden Microsoft sign-in button.

**Note what has LEFT this list: the public site is no longer locked.** `PUBLIC_SITE` has been `open`
since 2026-11-25, so each shelter's own Website setting decides it. The last edition's item 6 — *"the one
user-visible thing it shipped is the one nobody can see"* — no longer applies as written.

**BUT DO NOT READ THAT AS 'the public pages are checkable now'. I wrote that, and then measured it and it
is false.** Loaded signed-out in a browser, **`lannacareforanimals.org` shows *Our site is under
construction*** — the deployment-wide flag is `open`, and **Lanna's own console Website setting is not**.
So the two notes about public pages (the shelter's own logo, the home-page headline) are **still not
visible to a signed-out visitor on the shelter's own site**; what changed is only *which* setting hides
them, and that is one Lutan can now change himself. **`cooperjaidee.org` IS fully public** and renders
its product pages to a signed-out visitor, measured the same way — so the product half of `0.53.0`'s note is
confirmed and the shelter half is not.

## 6. For the planner, not for the next release

Nothing below is owed by a release (a release ships what is already on `main`), and all of it is filed.

- **Register `site_content.hero_eyebrow_th`, `hero_heading_th`, `hero_place_th`**, or name them in
  `DELIBERATE` with a reason (section 2); until then the release-time check is red on production and test.
  **Deciding which is the real work**: their siblings on the same table (`tagline_th`, `hero_alt_th`) *are*
  registered and do get a Thai draft, so hand-entry here may be an oversight rather than a choice.
- **The `translations-unlisted` scanner misses every `_th` column in a multi-column `alter table`**
  (section 2). A blocking CI job that passes while a gap exists. **The more valuable of the two fixes.**
- **`0479` and `0480` declare `-- consumer: none yet (… a later batch)`, and that batch is in THIS
  release** (#2082/#2087). A stale header only. **The runner names the hole itself:** *"2 file(s) declare
  `-- consumer: none` … a reader shipped since, even in the same release, gets no warning here."*
- **Dev's sign-in redirect allow-list still carries two production `/auth/callback` addresses**
  (`lannacare.org`, `cooperjaidee.org`), **fourth release running.** `check-deployed-hosts.mjs` exits 0
  because it checks presence, not the absence of extras.
- **`#pvtmo`** `public-views` near its timeout — **passed first time again**, 19 of 19 on two separate
  heads. **Two clean releases running**, so `0.52.1`'s 5m16s still reads as an outlier.
