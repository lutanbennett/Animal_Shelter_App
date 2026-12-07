# Feature test plan

## Header

| | |
|---|---|
| Feature | Website-update photos show on the review screen |
| Backlog item | `docs/backlog.md` → `#advid` |
| Branch / worktree | `claude/adopter-files-display` |
| Dev server | port 3003 |
| PR | PR 1 (migration), PR 2 (screen), PR 3 (check script) |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | yes (0498, PR 1) |
| Tested at SHA | the PR head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `supabase/migrations/0498_*`, `scripts/check-can-see-drive-file.mjs`, `src/lib/releases.ts`
- [x] Cards affected identified: `adoption_news` (and any card carrying `resident.adoption_news`); admin; signed-out public unaffected
- [x] Out of scope written down: video (it cannot reach this screen, see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`: `gates: typecheck=0 lint=0 test=0 build=0`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `apply-migrations.mjs --status` reviewed: 1 pending
- [x] `--dry-run` ok
- [x] Applied to dev
- [x] File is re-runnable (`or replace`)
- [x] Existing rows still read correctly: `check-can-see-drive-file.mjs` agrees with the plain selects
- [x] Exercised against real rows through the route: 200 / 404 / 404, see the matrix
- [x] Down-migration not written: re-running 0380 restores the old body
- [x] Production apply plan: 0498 with the next release, before or after the deploy (no code depends on the order)

## 4. Functional checks

- [x] Happy path: sent two photos through the public form, both show on `/website-updates` (screenshot looked at). Before 0498 both requests were 404
- [x] Data persists: a fresh headless session reads them
- [ ] Create / edit / delete — n/a: read-only change
- [ ] Empty state — n/a: unchanged
- [ ] Invalid input — n/a: no input changed
- [ ] Boundary cases — n/a: no limits changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the photo | 200 | 200 |
| exactly `adoption_news` | the photo | 200 | 200 |
| exactly `website_photos` | the photo | 404 | 404 |
| signed out | the photo | 404 | 404 |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual updated — n/a: it already describes the screen showing photos
- [x] Translatable strings (PR 2): one key, `photoCannotShow`, in `en.ts` and `th.ts`
- [x] Mobile viewport (375px): the failure tile is the same size as a photo; looked at on a screenshot
- [x] Browser console (PR 2): no page errors beyond the forced 404s
- [x] Network clean: photo requests 200

## 6. Regression

- [x] Nearest pages: the photo route's other kinds, via `check-can-see-drive-file.mjs`
- [ ] Shared file from a second page — n/a: only `releases.ts` data
- [x] Nothing merged from `main` was broken

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` (PR 2)
- [x] Design choices in `docs/decisions/2026-12-07-adopter-update-files-display.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: PR 3 changes only a developer check script; the notes for the photo fix went in with PRs 1 and 2
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA and deployed SHA — deferred: release manager
- [ ] Deploy and smoke test on test — deferred: release manager
- [ ] Timezone — n/a: no dates involved
- [ ] Boundary band — n/a: no threshold
- [x] Evidence is the tool's actual output
- [ ] Public pages — n/a: no public page changed
- [ ] Deploy safety lines — deferred: release manager
- [x] Migration and code that reads it in one PR: no, the route already calls the function
- [ ] Production dry-run and apply of 0498 — deferred: release manager
- [x] Rollback: re-run 0380's function body; a Pi code rollback does not revert it

## PR 2: the failure is visible

- [x] With the photo requests forced to 404 in headless Chrome, each photo shows the message and file name, at 1024px and 375px
- [x] With nothing forced, the photos show and no message appears

## PR 3: the check script proves something

- [x] `check-can-see-drive-file.mjs` on dev: signed-in logins now see files (admin 71, management 56, bill_management 27, volunteer 7 of 73 ids), no disagreements, exit 0
- [x] A copy with the pre-0498 function body (rolled back) fails: 7 disagreements each for service_role, admin and management, exit 1
- [x] A copy sending no shelter header fails with "no login sees any file", exit 1

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-can-see-drive-file.mjs` is vacuous for signed-in rows (no shelter claim) | fixed in PR 3 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Real adopter photos show after the release | production, Operations → news from the adoption pages |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list is empty or checked — pending: Lutan, after the release

Manual verification by: pending: Lutan looks on production after the release

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
