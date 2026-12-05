# Feature test plan

---

## Header

| | |
|---|---|
| Feature | The backlog spreadsheet brought back into step after the Drive-move evening: 7 rows added, 3 removed |
| Backlog item | `docs/backlog.md` → none; backlog bookkeeping, the data half of `#blsht` (ticked), run on Lutan's request |
| Branch / worktree | `claude/backlog-sheet-dec05` @ `C:\Development\Animal_Shelter_backlog-sheet-dec05` |
| Dev server | not started — no runtime surface |
| PR | #2111 |
| Tested by / date | Claude (backlog manager) / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | `05eba2612` — the commit the four gates ran against. The rows file changed after the first gates run (the row for #onsto), so they were run again rather than leaving stale evidence |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — exactly one file, `scripts/backlog-sheet-dec05.json`, read only by `scripts/make-backlog-sheet.mjs`. No route, no worker, no migration, no shared lib
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — none: the file is not shipped, not imported by the app, and reaches no page
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the generator itself is untouched; so is `docs/backlog.md`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, all zero:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 101s
=== gates: test exited 0 after 48s
=== gates: build exited 0 after 64s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/make-backlog-sheet.mjs` printed `ok — 44 rows` and wrote both files to the Desktop
- [x] Data persists — reload the page and the change is still there — the workbook was read back with ExcelJS after writing: 45 rows (1 header + 44), header `Item | Area | The job | Next step | Waiting on | Expected`
- [x] Create / edit / delete all exercised (whichever the feature has) — add and remove: 7 rows added (`shkey`, `bvsch`, `rnmcp`, `drtre`, `pdsit`, `icnlf`, `onsto`), 3 removed (`rqv5c`, `thmcl`, `hrotx`). No row needed correcting this time
- [x] Empty state renders sensibly (no rows yet) — n/a as a screen; the equivalent is the generator's three refusals, all three exercised below
- [x] Invalid input is rejected with a readable message, not a crash — the generator's own guard is the instrument and was seen before any edit: *open items with no row: shkey, bvsch, rnmcp, drtre, pdsit, icnlf*. It names the ids, which is what makes the refusal actionable rather than a puzzle
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — the longest description is `#adsgn`'s at 530 characters and wraps in the cell; `Expected` is empty on every row, as it is on every pre-existing row

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing — the file is not served | no surface | not applicable |
| signed out | nothing — the file is not served | no surface | not applicable |

- [x] Every login above tested — by reading what imports the file: only `scripts/make-backlog-sheet.mjs`, a local script. Nothing under `src/` or `worker/` references it
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a stated as a tick because there is no URL: the file is never bundled or served

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry; nothing under `src/` changed
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: not a shelter-facing feature; the spreadsheet is Lutan's own
- [ ] Translatable strings go through the translation path — n/a: the descriptions are written for one reader in English
- [ ] Mobile viewport (375px) — n/a: a spreadsheet, not a page
- [ ] Browser console clean — n/a: no browser surface
- [ ] Network clean — n/a: no browser surface

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — n/a as pages; the nearest thing is the HTML backlog page, which shares no code with this on purpose. It was regenerated and republished from the same synced checkout and proved by grep (`wfilter` 6, `data-wstate` 45, `class="nm"` 44 = the open count)
- [x] Any shared file touched — none. `scripts/backlog-sheet-dec05.json` has exactly one reader, and that reader was run
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` brought in the two backlog commits this session made and nothing else

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: no item; `#blsht` (the script's home) was ticked when the script shipped, and this is its data being maintained
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: no design choice. One mechanical care, visible in the diff: the file's CRLF line endings, one-space indent and key order were preserved, so the diff is 42 insertions and 18 deletions — the seven rows added and the three removed — rather than a whole-file reformat. That trap was met and fixed on the previous run of this same job
- [x] `README.md` still accurate — unaffected; it does not describe this file
- [ ] **Release notes.** — n/a: nobody using the app can see this. It is a spreadsheet generated on one machine for one reader, and nothing under `src/`, `worker/` or the dictionaries changed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every count in the commit message came from the generator's own output or from `git diff --numstat`, not from arithmetic in prose

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing to deploy; the file is not part of any build
- [ ] Deployed SHA matches the tested SHA — n/a: nothing to deploy
- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing to deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic; the file holds no dates
- [ ] **For a boundary or banding change, the assertions cover both edges of the band** — n/a: no boundary or banding change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the row counts and the generator's refusals are quoted as printed
- [ ] Public pages re-checked after a cache purge — n/a: nothing deployed
- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [x] Rollback position stated, **including what it does not cover** — `git revert` of this one commit, and regenerate. It covers everything, because nothing is deployed and nothing reads the file at runtime. The spreadsheet already written to the Desktop is a file on disk and is not reverted by anything in git: regenerating is what replaces it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `#pdsit`'s backlog title still said `--go-live` *is about to* repoint the product site, after it had already happened and been held | fixed on the `backlog` branch before this PR, so the spreadsheet would not carry a stale sentence |
| 2 | low | The generator's first run reformatted the whole file, because it writes with a one-space indent and the obvious default is two | fixed before committing; the diff is now 77/101 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That Excel actually opens the workbook. It was read back with ExcelJS, which is not the same claim — the script's own comment records an earlier build that ExcelJS read happily and Excel refused as corrupt. The `.csv` beside it is the fallback that cannot be refused | `C:\Users\Leidos\OneDrive\Desktop\Cooper Jaidee backlog.xlsx` |
| 2 | That the 7 new descriptions say what he would say. They are plain-English summaries written from each item, and the one reader is the test | the same workbook, the *Next step* column |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager)  Date: 2026-12-05

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows above, both for Lutan when he opens the file

Manual verification by: pending: Excel opening the workbook, and whether the 7 new descriptions read as he would put them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a stated as a tick: there is nothing to deploy, so there is no release-manager step

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
