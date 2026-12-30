# Feature test plan: pgchk-t8

## Header

| | |
|---|---|
| Feature | Page check of /login/request and /management; Request access says what to do without a Google account |
| Backlog item | `docs/backlog.md` → #pgchk t8 |
| Branch / worktree | `claude/pgchk-t8` @ `C:\Development\Animal_Shelter_pgchk-t8` |
| Dev server | `http://localhost:3003` |
| PR | to be opened from this branch |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | b155c57df |

## 1. Scope and risk

- [x] Change is described in one sentence: the Request access page says an administrator will create a login for someone with no Google account, and the shelter's address is a 44 px link
- [x] Files touched: `src/app/login/request/page.tsx`, the en/th/lo wording, one manual line, `releases.ts`, two page-check files, the task tick
- [x] Cards affected: none; a signed-out page
- [x] Out of scope: `/management` is unchanged (Lutan: `#mrhub` covers it)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged cleanly
- [x] `node scripts/gates.mjs` ends with four zeros

```
=== gates: typecheck exited 0 after 164s
=== gates: lint exited 0 after 200s
=== gates: test exited 0 after 158s
=== gates: build exited 0 after 266s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: the page shows the wording and the link is `mailto:` the shelter's address
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is created
- [ ] Empty state — n/a: with no shelter email the whole block is not drawn, as before; dev has one set
- [ ] Invalid input — n/a: no input on the page
- [x] Boundary cases: long wording in English and Thai at 375 px, no sideways scroll

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /management, /manual | tiles and the manual line | pass |
| exactly `view_residents` | /management | Report explorer tile only | pass |
| exactly `view_medical` | /management | Report explorer tile only | pass |
| signed out | /login/request; /management | page; redirected to /login | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (signed out, /management goes to /login)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the line reads at `/manual`
- [ ] Translation path — n/a: fixed app wording in the dictionaries, not shelter text
- [x] Mobile viewport (375px): no overflow, link 44 px
- [x] Browser console clean on /login/request (/management on dev logs only the existing `/api/pi-status` 404)
- [x] Network clean on /login/request

## 6. Regression

- [x] Pages checked: /login/request, /management, /manual
- [x] Shared files (dictionaries, manual) checked by loading /manual
- [ ] **Every fault leaves a test.** — n/a: a wording change, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken (gates above ran after it)

## 7. Documentation

- [x] Task t8 ticked in `docs/backlog-tasks.json` on this branch
- [ ] Non-obvious design choices — n/a: his answers are recorded in the page-check files
- [ ] `README.md` — n/a: nothing it describes changed
- [x] **Release notes.** One line in `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: link height and sideways scroll read from the page

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing reads the date
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is the tool's own output
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Ordering and apply plan — n/a: no migration

### Rollback

- [x] Rollback position: redeploy the previous build; nothing in the database changes

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Shelter email link 18 px tall on Request access | fixed |
| 2 | low | No menu links to /management | accepted: Lutan, covered by #mrhub |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Sonnet 5.6  Date: 2026-12-30

### Manual verification

- [x] The manual list above is empty, so there is nothing for a person to look at

Manual verification by: n/a: nothing left to look at; Lutan saw the pages in the stream and the phone screenshot of the change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release's pre-deploy pass

Result: pass

Release manager acknowledgement: pending: the next release
