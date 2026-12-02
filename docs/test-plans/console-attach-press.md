# Feature test plan — console-attach-press

## Header

| | |
|---|---|
| Feature | The Attach press made on the deployed test console and read back; the two-step production requirement written into the release procedure |
| Backlog item | `docs/backlog.md` → **#nodep** (ticked) |
| Branch / worktree | `claude/console-attach-press` @ `C:\Development\Animal_Shelter_console-attach-press` |
| Dev server | not started — the press was driven against the deployed test console, not a local server |
| PR | n/a: not yet — the PR does not exist at this commit |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `20449ea5c` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one real Attach press on the test console with the address read back, plus the production two-step warning in `docs/release-procedure.md`
- [x] Files/areas touched listed — `docs/release-procedure.md`, `docs/backlog.md` (the #nodep line), `docs/decisions/2026-12-02-console-attach-press.md`, this plan; no code
- [x] Cards affected identified — none: no code or access rule changed; the console is outside the card system by recorded decision, admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — production (Lutan's alone), any deploy, the content editor, the test console's stale "Does not answer yet" label (noted in the decision file, not changed)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in ("Already up to date")
- [x] `node scripts/gates.mjs` ends `gates: typecheck=0 lint=0 test=0 build=0`, pasted from this run:

```
=== gates: typecheck exited 0 after 120s
=== gates: lint exited 0 after 617s
=== gates: test exited 0 after 126s
=== gates: build exited 0 after 382s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no schema change
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration, nothing to undo
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — on `cooperjaidee-test.lannacare.org` as a driven product-admin session: added `press3022.lannacare.org` to Enquiry Proof Shelter, pressed Attach now, then `HEAD https://press3022.lannacare.org/` answered HTTP 200 on the first try
- [x] Data persists — the address row and attach flag were read back on the console after the press
- [x] Create / edit / delete all exercised — added, attached, then Remove (unmaps and detaches); the row is gone from the console and the address now answers 530
- [ ] Empty state renders sensibly — n/a: no UI changed
- [ ] Invalid input is rejected — n/a: no code changed; the `:invalid` count was 0 for the valid host
- [ ] Boundary cases checked — n/a: no code changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator (a list of people, not a card) | `/platform`, Website tab, Attach now | reachable at aal2 | reached; Attach and Remove worked |
| admin / any card login / signed out | n/a | n/a | n/a: no access rule changed; not exercised |

- [x] Every login above tested — the product administrator row only; the rest are n/a as written
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI change
- [ ] Manual updated — n/a: no user-facing change
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code changed
- [ ] Shared file touched checked — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing merged; gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — #nodep
- [x] Non-obvious design choices in `docs/decisions/` — `2026-12-02-console-attach-press.md`
- [x] `README.md` still accurate — it does not describe this
- [ ] **Release notes.** — n/a: a shelter administrator never meets this button, a product administrator does, and production carries none of it yet (no token, no Pi env), so a note would not be true on the day it ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the 200 and the later 530 are `curl` results; the Worker-without-Pi claim is the 2026-12-02 test deploy's own result recorded in the backlog item

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: no deploy needed or made; the Worker and the Pi already carried the values
- [ ] Smoke-tested on `test.lannacare.org` — n/a: docs-only change; the press itself was the smoke test on the test console
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted is the tool's actual output, unedited** — n/a: the gates block above is the run's own lines
- [ ] Public pages re-checked — n/a: the public site is untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen — n/a: no deploy
- [ ] Any new secret/env var exists in production — pending: production needs the two Cloudflare names set by Lutan on the Worker and on the Pi, as the new release-procedure section says

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] Production `--dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: docs only; reverting the commit restores the old procedure text

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | After Attach the card still says "Does not answer yet" until the page reloads; the address did answer (200) | deferred to backlog — for the planner to file; no code in this stream |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Production press, once Lutan has set the token on the Worker and the Pi | production console |
| 2 | Remove my login from `product_admins` on dev and its card-scoped login (commands in the decision file) | dev database |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's production press and the dev cleanup

Manual verification by: pending: Lutan, production press and dev cleanup

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
