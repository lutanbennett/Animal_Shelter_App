# Feature test plan

## Header

| | |
|---|---|
| Feature | `/api/pi-status` is answered where no Worker is in front, so dev pages stop logging 404s |
| Backlog item | `docs/backlog.md` → `#nf404` t1 |
| Branch / worktree | `claude/nf404-errors` @ `C:\Development\Animal_Shelter_nf404-errors` |
| Dev server | `http://localhost:3003` |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | 47ae2dd74 |

## What was found

Captured with headless Chrome over CDP on dev, before the fix: `/management/drive-links` and the Clinic Visits tab
of 25 residents. **One failing request on every page: `GET /api/pi-status` → 404**, asked by `askPiLost` in
`src/components/PiLostNotice.tsx` (on load, then every 30 s, so the count grows with time on the page; dev strict mode
doubles the first). It is the Worker's own path (`worker/pi-status.mjs`) and `next dev` has no Worker. No Drive link,
image or other request failed. Deployed, it was never a 404: the Worker answers it first.

After the fix, same capture: **zero** failing requests and zero console errors on Drive links, the Clinic Visits tab,
the new-visit page and visit pages, as admin (35 s on each, past the poll) and as a `view_medical`-only login.

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/api/pi-status/route.ts` and its test, backlog files
- [x] Cards affected identified: none; the route returns `{ up: true }` and reads nothing
- [x] Anything explicitly **out of scope** written down: the Worker and the banner are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zeros

```
=== gates: typecheck exited 0 after 77s
=== gates: lint exited 0 after 154s
=== gates: test exited 0 after 135s
=== gates: build exited 0 after 306s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: a read-only status answer
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: takes no input
- [ ] Boundary cases — n/a: takes no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Drive links, Clinic Visits | no failing requests | none |
| exactly `view_medical` | Drive links address, Clinic Visits | no failing requests | none |
| signed out | `/api/pi-status` | `{ up: true }`, no data; the banner is not mounted | not driven; the route reads nothing |

- [x] Every signed-in login above tested
- [ ] A login that should not have access is blocked server-side — n/a: the route holds nothing to protect, as the Worker's answer is public too

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [ ] Manual updated — n/a: nothing a user sees
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI
- [x] Browser console clean — no errors on the captured pages
- [x] Network clean — no 4xx/5xx on the captured pages

## 6. Regression

- [x] The pages nearest the change still work: Drive links, Clinic Visits tab, visit pages
- [ ] Shared file touched — n/a: no shared file changed
- [x] **Every fault leaves a test.** `src/app/api/pi-status/route.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: the reason is in the route's own comment
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: only dev servers and a directly reached Pi ever showed the 404, in the browser console
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Deployed-build checks — deferred: release manager, with the next release

### Rollback

Revert the commit; no schema, no data.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

Nothing.

## Sign-off

Automated checks by: Claude  Date: 2027-01-01
Manual verification by: n/a: no UI change for anyone to look at

Result: pass
