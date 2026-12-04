# Release handover — after 0.53.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-04-0-53-0.md` is what actually happened; this is the delta since the `0.52.1`
edition, for whoever runs the next one. Where the record already says something, this cites it.

**This edition is mostly SUBTRACTION, which is the unusual part.** Five things the last edition
carried as open are closed, and the single largest item on it — the production mail sender, unproven
for three releases — was settled by a delivered email. **Read section 1, then stop carrying what it
names.**

## 1. FIVE THINGS THE LAST HANDOVER CARRIED ARE CLOSED. DO NOT RECOPY THEM

Each was measured, not assumed; the record has the readings.

- **THE PRODUCTION MAIL SENDER IS PROVEN.** This was the first major release since
  `RELEASE_MAIL_ENV: "Production"` was set on 2026-11-06, so it is the first chance anyone has had to
  check. The delivered message reads subject **`[Production] LCA release 0.53.0: …`** from
  **`CooperJaidee Production`**, at `00:10:35Z`. **`#w4k9n` (e) is closed by a delivered email rather
  than a configuration value.** `sent 1, skipped 1`, the skip being the shelter's own address as always.
- **`#tsrot` — `lanna-care-test` as root — is FIXED**, by Lutan at a terminal on 2026-12-03, and the
  backlog item is already ticked. Proved twice here: `systemctl show … User` reads `lutan`,
  `find … -user root` is empty, the `.next.prev.stale-root-*` copy is gone, **and the test Pi deploy
  exited 0.** **So read a test Pi deploy's exit code again** — section 4 of the last edition is dead.
- **`#plnml` — `--plan`'s mail wording — is FIXED** by #2045, and this release is the case that could
  not be tested before. Both plans printed correctly: `--no-mail: nothing would be mailed (major
  releases new since 0.52.1: 0.53.0)`.
- **`#shnm8` is no longer a trap.** #2051 changed the code to `LCA` deliberately **and published a note
  saying so**, so `check-shelter-settings.mjs --env production` no longer prints `NAME DIFFERS` and
  populating `shelter_settings` later changes no subject line. Only `UNPOPULATED` remains, by design.
- **Test's two leftover `trial-*.proof.invalid` hosts are gone** (#2033); test and UAT both print
  `none (0 flagged in shelter_hosts…)`. And **`shelters.uses_environment_google` can now be read back**
  (#2027): `Exactly one holder: lanna` on production and UAT, which the last record had to list as
  something it could not say.
- **#1975's note was published here**, as the last edition instructed. That instruction worked, and it
  is worth knowing why: the note was **not** in `check-deferred-notes.mjs`'s candidate list, because its
  plan predates the range. **A handover naming an owed note is stronger than the script.**

## 2. `release-prs.mjs` UNDERCOUNTS WHEN ONE BRANCH CARRIES TWO PRs, AND ITS EXIT CODE CANNOT CATCH IT

**It reported 41 PRs; the release contained 42.** `claude/trial-signin-hosts` carries **#2044** and
**#2058** (merged `2026-12-03T13:39:59Z`, commit `458575911`), and only #2044 was listed, because the
script keys the range by branch.

- **It still exits 0, correctly on its own terms** — it checks that every added migration and test plan
  belongs to a listed PR, and #2058's plan belongs to the branch it did list. **So "exit 0" does not
  mean the count is right.**
- **Check it cheaply:** the range is contiguous by number, so a gap in the printed list is the tell.
  `gh pr view <the missing number> --json state,headRefName` settles it in one call, and
  `git merge-base --is-ancestor <its commit> HEAD` confirms it is really in the range.
- Filed for the planner. **Quote the number you verified, not the script's.**

## 3. THE NOTES GAP IS NARROWER THAN IT HAS BEEN, AND THE REMAINING HALF IS THE IMPORTANT HALF

**Fifty notes across five releases have never been read on the `/releases` page** (last reading
`0.49.3`), and that is still the oldest and cheapest gap. **But this release read its own twelve** — in
the delivered email, where they render correctly, quotes and arrows intact, no `[object Object]`.

**Be exact about what is left, because it is the part that can hurt:** the mail carries *every* note to
an admin, so it says nothing about the page's **per-audience filtering** — seven `admin: true`, one
tagged `sign_in_settings`, four plain. **A wrong tag hides a note from the people it is for, and only
the page shows that.** So the sitting still wants two logins, Admin and ordinary — but it is now
checking filtering rather than whether the text came out at all.

## 4. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **The runbook's deploy-log paragraph is now RIGHT and held again today.** His log was on disk during
  the build, 30,288 bytes, UTF-16 (`head -c 2 … | od -c` → `377 376`), decoded with `tr -d '\000'`
  before grepping. Nothing to re-derive: it is in the runbook.
- **`--verify` needed a built base for the SIXTH release running** — `origin/main`'s `releases.ts` plus
  exactly the notes the cut adds. **Expect it; it is not a bad cut.** All 17 passed, `[12 vs 12]`.
- **`audit:prod` exits 1 and the release is still clean.** `audit:register` is the one that judges:
  exit 0, one registered advisory (`glob`, `GHSA-5j98-mcp5-4vw2`), `ws` still absent. **Do not read
  `audit:prod`'s exit code as a stop.**
- **`check-deferred-notes.mjs` over-lists by re-reading an older cut point** — 13 candidates here, six
  of them `0.52.1`'s already-shipped plans. **That is the right direction; do not narrow it.** Budget
  one real look each, and remember the last edition's lesson: **a reason can expire without anybody
  touching the plan.**
- **No `wrangler.jsonc` var changed, third release running**, so nothing went live at a Pi build and
  `#flrwh`'s shape could not occur. Measured, not assumed.
- **`main` did not move**, all three Pi clones were pinned `--ref c6c9becde`, and there was no
  code-identity diff to run.
- **Home icons read `544 unchanged, 0 updated` in about a minute**, the exact mirror of `0.52.1`'s
  `544 updated` in 25 minutes. **Neither figure is a fault:** the icons are drawn from the app palette,
  which this release did not touch — it changed the product *site*'s colours.
- **THE RUNBOOK STILL NAMES A FILE THE PRODUCTION PI HAS NOT GOT, and it is `#rbenv`, not `#rbdoc`.**
  **`docs/release-procedure.md:804` says to append the two Cloudflare values to the production Pi's
  `.env.local`, a file that clone does not have** (it reads `.env.deploy.production` as the overlay, and
  that is also the stronger home). Harmless today because `#nodep` is closed and both machines hold both
  values — **which is why it will sit there**: the step is not walked again until someone needs it, and
  then they will edit a file that does not exist and see nothing change. **`#rbdoc` IS TICKED:** #2053
  fixed its deploy-log paragraph, and its text never named this step, **so this half was closed by
  accident rather than done.** Filed as **`#rbenv`** on 2026-12-04 for exactly that reason. **Left open
  deliberately** — fixing it is out-of-scope work for a release.

## 5. OUTSTANDING, AND ALL OF IT IS LUTAN'S HANDS

Not blockers, and not work the next release manager can do. **The list is shorter than it was.**

1. **`STATUS_READ_TOKEN` on the production Worker.** **Four PRs' visible effect still waits on it**,
   four editions running. **Still the single highest-value value he could set.**
2. **The `/releases` page, as Admin and as an ordinary login** — fifty notes, five releases, and now
   specifically the per-audience filtering (section 3). **One sitting.**
3. **The four System status tiles added at `0.51.0`**, still unseen on production, four releases running.
4. **The seven new cards on Settings → Who does what**, and giving one to a role. They applied and no
   role gained a card or a cell, which is the safety property rather than the feature.
5. **The Daily backup tile.** `status.json` holds `result:"ok"`, `count:15`; nobody has seen the tile.
6. **The public site is still locked to visitors** (`#pl7aq`) — and this release's most plainly visible
   change is *the product's pictures now showing to a signed-out visitor*, on `cooperjaidee.org`. **So
   the one user-visible thing it shipped is the one nobody can see.**
7. **No trial shelter on production**, so two releases of trial work are unexercised there. Production
   did re-assert `trial-1.cooperjaidee.org` as an attached host — the host, not a shelter behind it.
8. **The Azure registration** behind the hidden Microsoft sign-in button — though #2050 has now removed
   the tick, so this is tidier than it was.
9. **A printed enclosure tag scanned with a real phone.** The whole point of the short code is sun and
   dust; the code generates and the link resolves, which is not the same claim.

## 6. For the planner, not for the next release

Nothing below is owed by a release (a release ships what is already on `main`), and all of it is filed.

- **`#rbenv`** (filed 2026-12-04) — `release-procedure.md:804`'s `.env.local` (section 4). **Not `#rbdoc`**, which is ticked and never named this step.
- **`release-prs.mjs`'s branch-keyed undercount** (section 2) — new, and the exit code cannot catch it.
- **Dev's sign-in redirect allow-list still carries two production `/auth/callback` addresses**, third
  release running. `check-deployed-hosts.mjs` exits 0 because it checks presence, not absence of extras.
- **`#pvtmo`** `public-views` near its timeout — **it passed first time here**, 19 of 19 green with no
  re-run, so `0.52.1`'s 5m16s still reads as an outlier rather than a trend. One clean run is not proof;
  if it goes red again that is a finding about the check's runtime.
- **`#tpcpy`** six PRs sharing one plan — **and the counter-evidence is now in:** 41 plans this release,
  every one with a `Result:`, none unsigned, none a copy. **Which argues harder than before against
  making `check-test-plan.mjs` stricter:** the gate did not change and the plans did.
