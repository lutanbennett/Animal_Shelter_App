# Feature test plan

## Header

| | |
|---|---|
| Feature | An origin's approved photos and videos on the website |
| Backlog item | `docs/backlog.md` → `#ostry` t7 |
| Branch / worktree | `claude/ostry-media` @ `C:\Development\Animal_Shelter_ostry-media` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | this one |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | yes: 0674 |
| Tested at SHA | 4a7106b08 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: approved origin photos and videos show on the public "Where they came from" page, each approved per item.
- [x] Files/areas touched: `/adopt/[id]`, `/adopt/[id]/origin`, `/photos/approve`, `/admin/origins/[id]`, review hub queues, photo approval loader and actions, dictionaries, manual, release note, `0674`.
- [x] Cards affected: approve_photos (new Origin media tab, may now see, answer and delete origin media), edit_origins (items show where they stand), review hub (one more count). Admin and signed-out public affected.
- [x] Out of scope: adopted animals' journey page shows neither story nor media.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 117s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 82s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the dry run reports 674 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable; the one-time reset of existing rows is guarded by the view not yet existing
- [x] Existing rows still read correctly: the three origin files already on dev went back to waiting and appear in the queue
- [x] Constraints exercised in `supabase/harness/origin_media_public.sql` (HARNESS OK): born unapproved; waiting file absent from the view and refused by the proxy test; approved file present and served
- [ ] Down-migration written — n/a: the header of 0674 states how to undo it
- [x] Production apply plan: apply 0674 to production before the release that carries this code; it returns origin media already filed there to waiting

## 4. Functional checks

- [x] Happy path: upload two photos and a video, approve one photo and the video, signed-out page shows and plays them
- [x] Data persists — the origin screen reads back Approved / Waiting after reload
- [ ] Create / edit / delete all exercised — n/a: create and approve driven; Remove in the queue not pressed, it is the event queue's action with another owner type
- [x] Empty state: with nothing approved the profile draws no link and the page shows not found
- [x] Invalid input: a webm file is refused with "is not an MP4 or MOV video"
- [ ] Boundary cases checked — n/a: no new typed fields

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `edit_origins` + `approve_photos` | origin screen, Origin media tab | upload, approve | pass |
| exactly those two + `review_hub` | `/review` | count of waiting origin media | pass |
| signed out | approved files and page | 200; waiting file 404 | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side: signed out, the waiting file answered 404 from the proxy

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry added
- [x] Manual updated (`src/lib/manual/en.ts`) and read at `/manual`
- [x] Translatable strings: English, Thai and Lao added to the dictionaries (no database prose added)
- [x] Mobile viewport (375px): public page, queue, origin screen, review, manual, no sideways overflow
- [x] Browser console clean apart from `/api/pi-status` 404, which dev always answers
- [x] Network clean apart from the same `/api/pi-status` 404

## 6. Regression

- [x] Nearest pages: `/adopt/<id>`, the other approval tabs' counts, `/review`, `/manual`
- [x] Shared files loaded from a second page (`/review`, `/manual`); `check-public-views.mjs` 835 assertions all ok
- [ ] Every fault leaves a test — n/a: a new feature; its gate is held by the harness above and `review-hub.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Design choices in `docs/decisions/2026-12-31-origin-media-website.md`
- [ ] `README.md` still accurate — n/a: it does not describe origins
- [x] **Release notes.** A line added to `unreleased`, tagged approve_photos and edit_origins
- [x] Commit messages say why
- [x] Claims were measured: auto-approval read from 0346 and dev rows; signed-out results from a driven browser

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked after cache purge — deferred: release manager
- [ ] Production deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering: apply 0674 to production before the deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a rewriting migration (0674 clears approval on origin media) — deferred: release manager
- [x] Apply plan stated: 0674, production project, before the deploy
- [x] Rollback: redeploy the previous ref; 0674 stays, its cost being that new origin uploads wait with no tab to approve them on

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | Origin uploads were approved on save, so publishing on approval would have exposed all of them | fixed in 0674 |
| 2 | low | `check-photo-approval.mjs` fails on its own harness insert (no shelter header), not on this change | for the planner to file |

## Left for manual verification

Nothing: the signed-out pages and the queue were driven in a real headless browser.

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item was checked — n/a: the list is empty

Manual verification by: n/a: nothing listed for a person to look at

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: the planner batches the release

Result: pass

Release manager acknowledgement: pending: the release that carries this
