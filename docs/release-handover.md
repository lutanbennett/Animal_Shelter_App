# Release handover — after 0.57.3

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-16-0-57-3.md` is what actually happened; this is the delta since the `0.57.2`
edition, and where the record already says something this cites it.

**`0.57.3` was a MINOR release that MAILED NOBODY**, on *"Let's do a minor release, no email and note
gaps in test"*. **17 PRs, four notes, five migrations, and it cost him ONE touch.**

## 1. AN APPLIED MIGRATION WAS EDITED, AND A MIGRATION THAT NEVER EXISTED WAS APPLIED TO DEV

**The finding of this release. Every database ended up sound; the process did not, and it took three
measurements to tell those apart.** Full sequence in the record; what a release manager needs:

- **`--status` on dev says `EDITED AFTER APPLY` for `0544_bills_by_email.sql`.** The edit (`235dd0fce`)
  added the `definer_all` policy on a new table. **Production and UAT got the edited file** — both read
  *every checksum still matches*, and the edit is an ancestor of the release SHA.
- **The policy is present on all three**, read from `pg_policy` directly, and the strict tenancy lint
  agrees on production and test. **So "dev is missing a policy" is wrong** — and so was the next
  explanation, that `0544` had simply been re-applied.
- **`--drift test` is what settled it.** Dev holds **two** `schema_migrations` rows with no file on
  `main`: the pre-rename `0543_bills_by_email.sql` **and `0545_bills_email_refusals_definer_all.sql`,
  which has never existed in git on any branch.** The policy reached dev as an uncommitted migration,
  which was then folded into `0544` and discarded.

**What to take from it, because the shape will recur:** `--status` alone cannot distinguish *edited*,
*re-applied* and *applied from a file that was never committed*. **`--drift <env>` names the orphan
rows and is the check that tells them apart.** Run it on **all three** environments and read dev's
answer rather than skimming for *No drift* — this release's first pass grepped only for that string and
nearly recorded dev as clean.

## 2. THE CODE-IDENTITY CHECK WAS EXERCISED FOR REAL, FIRST TIME IN SEVEN RELEASES

`main` advanced from the release SHA `8f035c467` to `76e5da880` while the deploys ran — the Backlog
session's last merge, landing moments before its hold. **All three Worker deploys built from `76e5da880`
and all three Pi builds were pinned with `--ref 8f035c467`.**

- **The allow-listed diff between the two is EMPTY**; the only file differing at all is
  `docs/backlog-tasks.json`. **So the served code is identical and nothing was done**, which is the whole
  point — the trap is rebuilding a Pi to chase a SHA.
- **`/api/version` reports the PI's commit, not the Worker's**: all eight hosts answered `0.57.3` at
  `8f035c467` while the Worker bundles came from `76e5da880`. Do not read that as a contradiction.
- **Pin every Pi build with `--ref <release sha>` and the diff stays this small.** `0.54.2` was the last
  real exercise before this one; six releases in between were satisfied trivially.

## 3. ASK THE BACKLOG SESSION TO HOLD — THIRD RELEASE, AND IT STILL EARNS ITS KEEP

`main` was `76e5da880` from before the first Worker build to the end of his upload. **The hold is also
what made §2 small**: one backlog commit slipped in before it took effect, and nothing after.

## 4. A PREDICTION WRITTEN BEFORE THE RUN IS WORTH MORE THAN A FIGURE READ AFTER IT

`0543` seeds two cost types per shelter. **Predicted in the cut plan: `bill_kinds` 42 → 46 on each
database. Measured after: exactly that**, two kinds × two shelters, against a `bill-tables-counts`
before-picture taken on both. **Take the before-picture of the table the migration writes**, as the
runbook says, and the arithmetic is checkable instead of plausible.

**Also worth copying: read the DIRECTION of every constraint change.** Five migrations, two touching
CHECKs, and **both only widen or loosen** (a new `purpose` value; `taken_by` losing `not null`), so no
existing row could fail. That one reading is what made a five-migration release safe to apply without a
rehearsal.

## 5. TEST GAPS, AND ONE CORRECTION OF MINE

`check-test-plan.mjs --base 84567ec8a` **exit 0**, 17 plans, **117 pre-production gates deferred** — the
largest yet, which is what seventeen PRs costs.

- **I reported a test plan as naming the wrong migration and I was wrong.** `vmail-handler.md` line 13
  reads `0544` correctly; the `0543` strings below it each say *"before the rename"*. **I grepped the
  name and did not read the line.** The Backlog session checked rather than taking my word, which is the
  behaviour to keep. **Before filing a plan as wrong, read the row that states what it carries.**
- **`semver` 7.8.5 (`GHSA-rfgr-cjwv-66j6`, ReDoS in range parsing) is NEW in the production tree**, via
  `next → sharp` — **not** via this release's new dependency, which was checked with `npm ls` rather
  than assumed. **`audit:prod` reads 8 (4 moderate, 4 high)**, up from 7; `terser` unassessed for the
  **fifth** release.
- **This release adds a production dependency**: `postal-mime@^4.2.1`, 819 packages.
- **`0544` ships a Worker route for incoming mail that nothing routes to yet** (`#vmail` t5 is the
  Cloudflare forward, his hands). Exists and unreachable is the safe state.
- **Thai: two of four notes disclose unchecked Thai.** Eighth release.

## 6. SMALL THINGS WORTH ONE LINE EACH

- **The `tg.cooperjaidee.org` purge re-check now succeeds**, where `0.57.2` could not reach it before his
  deploy created the host. Both production zones purge with no hand step, **tenth release**.
- **The clones' stylesheets differ from the SAME pinned commit** — production and UAT `100,097`, test
  `100,151` — which settles that it is the clones' baked configuration and not the commit. *Identical to
  the build* **within** a clone is the only comparison that means anything.
- **`sync-home-icons.mjs --env production`**: 624 images, 576 unchanged, 40 updated, **8 created**.
- **He typed "merge" on the cut PR.** Merge-on-green did not need it; it was already green on its own
  head commit. Not a cost, but do not read it as a gate returning.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` / `cdeca9cbc4de`);
  compare **within** an environment only. `strip-baked-env` removed **23** on all four builds.
- **Production and UAT both read 545 applied / 0 pending with matching checksums**, fourth release in
  which the two deployed databases agree.
- **`--secrets` is still NOT used on production** (`0.57.1` §1 is still the reason). **24 secrets**
  before and after.
- **The six deferred notes answered at `0.57.1` stay answered**; ten remain `waiting` and none is a
  release's to close. `docs/deferred-notes-settled.json`'s `since` is a **commit** — do not advance it.

## 8. THE OLDEST GAPS

- **The `0.51.0` System status tiles are still unseen on production — SIXTEENTH release.**
- **The two auth-mail Worker secrets are still absent**, and are *in* `.env.deploy.production`, so a
  future `--secrets` deploy pushes them whether or not anyone decided to.
- **147 notes across seventeen releases have never been read on `/releases`.**
- **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false
  since `#rmaud`, **fourth release named and not fixed**.
