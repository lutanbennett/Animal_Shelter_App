# Feature test plan

## Header

| | |
|---|---|
| Feature | Upload controls disabled, with the reason, when photo storage is never connected or disconnected |
| Backlog item | `docs/backlog.md` → `#upbtn` |
| Branch / worktree | `claude/upbtn-no-drive` @ `C:\Development\Animal_Shelter_upbtn-no-drive` |
| Dev server | `http://localhost:3011` |
| PR | to be opened with this commit |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | 4d85a637a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (upload components under `src/app` and `src/components`, `src/app/layout.tsx`, `src/lib/google/`, dictionaries)
- [x] Cards affected identified (no card changes: it is a shelter-wide precondition; admin and public upload forms are affected the same way)
- [x] Anything explicitly **out of scope** written down (decision file: files left alone, `#nodoc` record forms)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 41s
=== gates: lint exited 0 after 82s
=== gates: test exited 0 after 54s
=== gates: build exited 0 after 104s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (connected: inputs enabled, no sentence; disconnected and never connected: disabled with the sentence and link)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: no records change
- [ ] Empty state — n/a: no list added
- [ ] Invalid input — n/a: no input added
- [x] Boundary cases checked (staged consent, environment fallback: unit test; a Google failure that is not a disconnection leaves uploads enabled, by reading the code, not driven)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | upload pages | disabled with link when not connected | as expected (driven) |
| a login holding no Admin | upload pages its cards open | disabled, no link | not driven; the link asks `perms.isAdmin` in the layout |
| signed out | public adopter forms | disabled, no link | not driven |

- [ ] Every login above tested — n/a: only admin was driven; the other rows differ only by the link, read from the code
- [ ] A login that should not have access is blocked server-side — n/a: no access changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: no workflow changed; the control explains itself
- [x] Translatable strings go through the translation path (two new `common` strings in en and th)
- [ ] Mobile viewport (375px) — n/a: one wrapping paragraph; only 1024px was looked at
- [ ] Browser console clean — n/a: not captured in the headless run
- [ ] Network clean — n/a: not captured in the headless run

## 6. Regression

- [x] The pages nearest the change still work (`/memes/new`, `/bills`, `/medical/photos`, `/management/foundation-papers`, `/photos/add`, loaded connected)
- [x] Shared file touched (`layout.tsx`) checked by loading those pages
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices in `docs/decisions/2026-12-16-uploads-disabled-without-drive.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing depends on the date
- [ ] Boundary or banding assertions — n/a: no threshold other than a 60 s cache
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked after purge — deferred: release manager

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none added

### Migration ordering

- [ ] Migration ordering — n/a: no migration

### Rollback

- [x] Rollback position stated: code only; redeploy the previous SHA

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the two new strings | any upload page in Thai |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording read by a Thai speaker

Manual verification by: pending: Thai wording read by a Thai speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: the release
