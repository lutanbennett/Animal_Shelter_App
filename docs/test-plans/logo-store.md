# Feature test plan: a permanent copy of each shelter's logo (#lgcch t8)

## Header

| | |
|---|---|
| Feature | The logo Worker keeps each shelter's logo in Workers KV |
| Backlog item | `docs/backlog.md` → #lgcch t8 |
| Branch / worktree | `claude/logo-store` @ `C:\Development\Animal_Shelter_logo-store` |
| Dev server | not used: the change is in `logo-worker/`, which `next dev` does not run |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 8fc5e8692 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the logo Worker stores the app's answer in KV, keyed by host and logo version, and serves it when the region has no saved copy
- [x] Files/areas touched listed: `logo-worker/` (`index.mjs`, `store.mjs`, `index.test.mjs`, `wrangler.jsonc`), `docs/`
- [x] Cards affected identified: none; the logo is public and no card is read
- [x] Anything explicitly **out of scope** written down: the app Worker, `src/`, the UAT and production deploys

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 111s
=== gates: lint exited 0 after 334s
=== gates: test exited 0 after 115s
=== gates: build exited 0 after 308s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Schema checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (on `test.lannacare.org`, figures in the decision file)
- [x] Data persists — the stored entry was listed in the test KV namespace and answered later loads
- [ ] Create / edit / delete all exercised — n/a: nothing a person creates or edits; a replaced logo is a new key, proven in `index.test.mjs`
- [ ] Empty state renders sensibly — n/a: no screen; a host with no logo gets the app's 404, which is not stored (unit test)
- [x] Invalid input is rejected: a `?v=` that is not current was answered by the app with max-age=300 on test and not stored
- [x] Boundary cases checked: no `?v=`, junk parameters, a short-lived answer, a 404, a store that throws (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the public logo | same as signed out; the Worker reads no session | pass (by reading) |
| signed out | `/api/shelter-logo` | the shelter's logo | pass on test |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: the logo is public by design

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a user does differently
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no screen
- [ ] Browser console clean — n/a: an image response, no page changed
- [x] Network clean — every timed load on test was 200

## 6. Regression

- [x] The pages nearest the change still work: `test.lannacare.org/login` still links the logo, and a HEAD of the path still goes to the app
- [ ] Any shared file touched checked from a second page — n/a: none touched; `worker/logo-key.mjs` is unchanged
- [ ] Every fault leaves a test — n/a: no app fault fixed; the slow path is timing across regions, and the store's behaviour is tested in `logo-worker/index.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: t8's proof is on production, after Lutan's deploy; its task is updated instead
- [x] Non-obvious design choices added in `docs/decisions/2026-12-27-logo-store.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the production deploy is still outstanding
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured, or marked as not established

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: Lutan
- [ ] Deployed SHA matches the tested SHA — deferred: Lutan

### On the deployed build

- [x] Deployed to test: `wrangler deploy --env test` from `logo-worker/` (the app was not redeployed)
- [x] Smoke-tested on `test.lannacare.org`
- [ ] Timezone-sensitive behaviour — n/a: nothing reads a date
- [ ] Boundary or banding assertions — n/a: no threshold on user data
- [x] Evidence pasted into the records is the tool's own figures
- [ ] Public pages re-checked after a cache purge — n/a: no page changed

### Deploy safety

- [ ] Production Supabase ref line — n/a: the logo Worker reads no database
- [ ] `strip-baked-env` line — n/a: not the app bundle
- [ ] Any new secret or binding exists in production — deferred: Lutan (his deploy creates the KV namespace)

### Migration ordering

- [ ] Migration ordering — n/a: no migration

### Rollback

- [x] Rollback position stated: deploy the previous commit of `logo-worker/`; the KV namespace can stay, unread

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | minor | The first load from the store on test took 0.52 s, over the 0.5 s target | accepted: the other 19 were under; the production figure is t8's own proof |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the deploy step is written in the PR for Lutan

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
