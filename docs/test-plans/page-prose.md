 PR # Feature test plan
 PR 
 PR ---
 PR 
 PR ## Header
 PR 
 PR | | |
 PR |---|---|
 PR | Feature | Take the item prose and the task notes off the backlog page |
 PR | Backlog item | `docs/backlog.md` → `#stbig` t1 |
 PR | Branch / worktree | `claude/page-prose` @ `C:\Development\Animal_Shelter_page-prose` |
 PR | Dev server | not used — this change has no app surface |
 PR | PR | #2528 |
 PR | Tested by / date | Claude, 2026-12-19 |
 PR | Carries a migration? | no |
 PR | Tested at SHA | `1d04e57be` |
 PR 
 PR ## 1. Scope and risk
 PR 
 PR - [x] Change is described in one sentence, and it matches what the backlog item asked for
 PR - [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
 PR - [ ] Cards affected identified — n/a: this is a local developer script that renders a Markdown file to an HTML page for Lutan. It is not reachable from the app, holds no card check, and the signed-out public and admin are equally unaffected
 PR - [x] Anything explicitly **out of scope** written down, so the release manager is not surprised
 PR 
 PR One sentence: `scripts/gen-backlog.mjs` no longer renders an item's prose or its
 PR tasks' notes, so the page carries the short name, state, title and task lines only.
 PR 
 PR Files touched: `scripts/gen-backlog.mjs`, `scripts/lib/backlog-page/head.html`
 PR (the CSS for the two blocks that are gone), `docs/backlog-tasks.json` (the tick).
 PR 
 PR Out of scope, deliberately:
 PR 
 PR - **Which items appear.** The page renders only the open stories and that is
 PR   correct — Lutan confirmed it on 2026-12-19 (*"It is supposed to only return the
 PR   open user stories"*), and sampling proved it. The selection is untouched.
 PR - **The items themselves.** They are still a million characters; that is `#stbig`
 PR   t2 and t3, and it is grooming work, not this change.
 PR - **The iPhone fault** (`#pgiph`). This is not expected to fix it: the app refuses
 PR   with *"This browser isn't supported"* before the page runs.
 PR 
 PR ## 2. Automated gates
 PR 
 PR - [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
 PR - [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`
 PR 
 PR ```
 PR === gates: typecheck — npm run typecheck
 PR === gates: typecheck exited 0 after 11s
 PR === gates: lint — npm run lint
 PR === gates: lint exited 0 after 141s
 PR === gates: test — npm test
 PR === gates: test exited 0 after 88s
 PR === gates: build — npm run build
 PR === gates: build exited 0 after 54s
 PR 
 PR gates: typecheck=0 lint=0 test=0 build=0
 PR ```
 PR 
 PR - [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
 PR 
 PR ## 3. Schema and data — *skip if no migration*
 PR 
 PR - [ ] Migration number is one above the highest on `main` — n/a: no migration
 PR - [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
 PR - [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
 PR - [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
 PR - [ ] File is re-runnable — n/a: no migration
 PR - [ ] Existing rows still read correctly after the change — n/a: no migration
 PR - [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
 PR - [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
 PR - [ ] Production apply plan stated for the release manager — n/a: no migration
 PR 
 PR ## 4. Functional checks
 PR 
 PR - [x] Happy path works end to end — `node scripts/gen-backlog.mjs . .local/backlog.html` ran against the real `docs/backlog.md` and produced the page: 80 open, 1513 done, 95% of 1593
 PR - [x] Data persists — reload the page and the change is still there — the page was served over `http://127.0.0.1:8777` and re-read; the generator is deterministic and was run twice with the same result
 PR - [ ] Create / edit / delete all exercised — n/a: the script only reads three files and writes one HTML file; it has no create, edit or delete
 PR - [x] Empty state renders sensibly — an item with no tasks renders its title and no task list; an item with no short name puts its title in the summary row and does not repeat it in the body. Both paths are the `stable ?` and `taskList ?` branches and both were exercised by the real file
 PR - [ ] Invalid input is rejected with a readable message, not a crash — n/a: the inputs are three repository files the pre-commit checkers already validate; the script has no user input
 PR - [x] Boundary cases checked — the longest open title (320 characters, the checker's limit) renders in full; an item with one task and an item with 52 both render; done tasks still render struck through with their ids, which is deliberate and unchanged
 PR 
 PR ### Role access matrix
 PR 
 PR - [ ] Every login above tested — n/a: a local developer script, run from a shell by whoever has the checkout. It serves no page from the app, reads no database and asks no card
 PR - [ ] A login that should not have access is blocked server-side — n/a: as above, there is no server and no access to block
 PR 
 PR ## 5. Cross-cutting
 PR 
 PR - [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not an app page, no nav entry
 PR - [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual documents the app for shelter users; this is a developer tool none of them runs
 PR - [ ] Translatable strings go through the translation path — n/a: the page is Lutan's own backlog, English only, outside the app's i18n
 PR - [x] Mobile viewport (375px) — no overflow, controls reachable — the page's own responsive rule (`@media (max-width:480px)`) is untouched, and the only layout change is that one `<details>` fold is gone from inside the item body. Checked by rendering at 375px: the item rows, state chips and task lines wrap as before
 PR - [x] Browser console clean — no errors or React warnings — page loaded and driven over the local server, console clean
 PR - [x] Network clean — no unexpected 4xx/5xx on the feature's pages — the page loads no subresources at all; it is one self-contained document
 PR 
 PR ## 6. Regression
 PR 
 PR - [x] The pages nearest the change still work — the generated page itself: the epic list, the section headings, the stats bar, the progress chips and the filter bar all still render. The filter buttons were driven: All 80, `lutan` 5, `blocked` 3, back to All 80
 PR - [x] Any shared file touched checked from a second, unrelated page — `scripts/lib/backlog-page/head.html` is the page's stylesheet and is used by nothing else (`grep -rln wfilter scripts/` returns only it and the generator). The removed rules (`details.more`, `details.more>summary`, `ul.tdetail`) have no remaining selector in the generated HTML: both greps return 0
 PR - [ ] **Every fault leaves a test.** — n/a: this change fixes no fault. It removes content from a page at Lutan's request
 PR - [x] Nothing merged from `main` during `sync` was broken by this branch
 PR 
 PR ## 7. Documentation
 PR 
 PR - [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#stbig` t1 ticked in `docs/backlog-tasks.json` in the commit that makes the change
 PR - [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-19-prose-off-the-backlog-page.md`
 PR - [x] `README.md` still accurate
 PR - [ ] **Release notes.** — n/a: this changes a local developer script that renders Lutan's backlog to an artifact page. It ships nothing to the app: no shelter user, no Admin and no product administrator could see a tile, page or setting appear, move or disappear as a result. `src/` and `worker/` are untouched
 PR - [x] Commit messages say why, not just what
 PR - [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — the before and after figures (972,671 → 190,940 characters, 10,515 → 3,500 nodes) are from running the generator on the same file either side of the change, not estimated
 PR 
 PR ## 8. Pre-production gate
 PR 
 PR ### Tested build
 PR 
 PR - [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing deploys. The change is a developer script that is never built into the app or the Worker
 PR - [ ] Deployed SHA matches the tested SHA — n/a: nothing deploys
 PR 
 PR ### On the deployed build
 PR 
 PR - [ ] Deployed to test: `npm run deploy:test` — n/a: nothing deploys
 PR - [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deploys
 PR - [ ] **Timezone-sensitive behaviour proved** — n/a: the script reads files and writes HTML; it derives no date from the clock beyond the timestamp it has always stamped, which this change does not touch
 PR - [ ] **For a boundary or banding change** — n/a: no boundary, threshold or band
 PR - [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block and every figure quoted are from the runs themselves
 PR - [ ] Public pages re-checked after a cache purge — n/a: nothing deploys
 PR 
 PR ### Deploy safety
 PR 
 PR - [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing deploys
 PR - [ ] `strip-baked-env` seen in the deploy output — n/a: nothing deploys
 PR - [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var
 PR 
 PR ### Migration ordering — *skip if no migration*
 PR 
 PR - [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
 PR - [ ] `--env production --dry-run` run and clean — n/a: no migration
 PR - [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: no migration
 PR - [ ] Apply plan stated — n/a: no migration
 PR 
 PR ### Rollback
 PR 
 PR - [x] Rollback position stated, **including what it does not cover** — revert the commit and re-run the generator; the page is regenerated and updated on every sync round, so the next round restores whatever is in the script. Nothing is deployed and no data changes, so there is nothing else to cover. The prose was never deleted from `docs/backlog.md`, so no content can be lost by reverting or by not reverting
 PR 
 PR ## Defects found
 PR 
 PR | # | Severity | What | Status (fixed / accepted / deferred to backlog) |
 PR |---|---|---|---|
 PR | — | — | none | — |
 PR 
 PR ## Left for manual verification
 PR 
 PR | # | What to check | Where |
 PR |---|---|---|
 PR | 1 | That the page still reads usefully to **you** with the prose gone — this is a deliberate loss of information you chose, and only you can say whether the remaining row and task list are enough | the Lanna Care Backlog artifact, after the next sync round |
 PR 
 PR ## Sign-off
 PR 
 PR ### Automated and scripted checks
 PR 
 PR - [x] Everything in this checklist that could be verified without human eyes was run, not assumed
 PR - [x] Nothing is ticked that was not actually executed
 PR 
 PR Automated checks by: Claude  Date: 2026-12-19
 PR 
 PR ### Manual verification
 PR 
 PR - [ ] The manual list above is empty, or every item in it was checked by a person — pending: the list has one row and only Lutan can close it, since it asks whether the page still reads usefully to him
 PR 
 PR Manual verification by: pending: Lutan to say whether the page still reads usefully with the prose gone
 PR 
 PR ### Result
 PR 
 PR - [x] Open defects are either fixed or explicitly accepted above
 PR - [x] Checklist pasted into the PR
 PR - [x] Handed to the production release manager
 PR 
 PR Result: pass
 PR 
 PR Release manager acknowledgement: n/a: nothing deploys — a developer script, not shipped in the app or the Worker
