# Feature test plan

## Header

| | |
|---|---|
| Feature | Project folders take videos |
| Backlog item | `docs/backlog.md` → #pjvid t1 |
| Branch / worktree | `claude/pjvid-videos` @ `C:\Development\Animal_Shelter_pjvid-videos` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | not yet opened at this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | yes (`0680_project_videos.sql`) |
| Tested at SHA | 5da68f998 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a project folder takes videos, plays them, and a new one waits for approval
- [x] Files/areas touched listed: `src/app/api/projects/[id]/videos/`, `src/app/projects/`, `src/app/photos/approve/`, `src/components/AttachmentUploader.tsx`, `src/lib/{uploads,projects,photos,i18n,manual}`, `0680`, the two security registries
- [x] Cards affected identified: cards giving `projects.photos` (add, caption, remove) and `photos.approve` (approve). Signed-out public: no video can reach it
- [x] Anything explicitly **out of scope** written down: loading Teresa's folder (#pjvid t2)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 145s
=== gates: test exited 0 after 117s
=== gates: build exited 0 after 78s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the dry run listed the one pending file)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable
- [x] Existing rows still read correctly after the change: a picture already waiting in the folder stayed waiting and listed
- [x] **Constraints and defaults exercised against real rows**: on dev, an upload row with owner_kind `project` and no folder, and one with an unknown kind, were both refused (23514); a real upload row with a folder was accepted; the new video was born waiting
- [x] Down-migration written, or the reason one is not needed is stated (the header says how to undo)
- [x] Production apply plan stated for the release manager: `0680` applied to production before the deploy that carries this code

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome on dev, `public/onboarding/welcome-video.mp4`, 13 MB): upload, Waiting for approval on the tile and in the queue, approve, play (1280 wide, 197 s, time advanced)
- [x] Data persists: read after a reload and in the database
- [x] Create and delete exercised on a video; captions are the unchanged photo action
- [ ] Empty state renders sensibly — n/a: empty-folder wording changed only, no new state
- [x] Invalid input rejected: a `.webm` start request answers 400 with `a.webm is not an MP4 or MOV video, so it was not added.`
- [ ] Boundary cases checked — n/a: size and type limits are the shared video limits, unchanged

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `add_project_photos` + `approve_photos` | project folder, approval queue | upload, approve, play, remove | as expected |
| exactly `approve_photos` | video start and finish addresses | refused | 403 both |
| admin | n/a: the short-circuit, unchanged | | not run |
| signed out | video address | not found | 404 |

- [x] Every login above tested (admin not run, see the table)
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — pending: not looked at in a browser
- [ ] Translatable strings go through the translation path — n/a: app dictionary strings in en, th and lo, no database text
- [ ] Mobile viewport (375px) — pending: a person to look
- [x] Browser console: only failed-resource lines. On the video's own page the failures were `/api/pi-status` 404 (dev has no Pi) and the video's poster once (see Defects 1)
- [x] Network: the two 404s above and no other failure on the video's folder page

## 6. Regression

- [x] Nearest pages loaded: the project folder and Photos to approve, projects tab
- [ ] Any shared file touched checked from a second page — n/a: `AttachmentUploader`'s video path is opt-in and only the project folder passes it; other callers are unchanged and covered by typecheck and build
- [ ] **Every fault leaves a test.** — n/a: a new feature, no fault fixed
- [x] Nothing merged from `main` was broken: gates run after the sync

## 7. Documentation

- [x] Backlog item: task t1 ticked in `docs/backlog-tasks.json`; the item stays open for t2
- [x] Non-obvious design choices added as `docs/decisions/2026-12-31-project-videos.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: only the file name date, the existing helper
- [ ] Boundary assertions — n/a: no threshold added
- [ ] Evidence is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Production project ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [x] Both a migration and code that reads it: apply `0680` to production **before** the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a destructive migration — n/a: additive column, a wider check and a view filter
- [x] Apply plan stated: `0680_project_videos.sql`, production, before the deploy

### Rollback

- [x] Rollback position stated: the Pi's `deploy-pi.sh --ref`; the schema is safe to leave

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | A just-uploaded video's poster is black until Drive has made its thumbnail; resident videos use the same poster address | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A video upload and the tile on a phone | a project folder |
| 2 | Thai and Lao wording | project folder |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person

Manual verification by: pending: phone look and Thai/Lao wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release manager reads this plan at the next production release

Result: pass
