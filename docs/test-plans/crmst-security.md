# Feature test plan — crmst-security

## Header

| | |
|---|---|
| Feature | CR-01 JSON-LD escaping and CR-02 roleless logins scoped to no shelter |
| Backlog item | `docs/backlog.md` → **CODE REVIEW OF src/ (DEC 2026): THE 3 MUST FINDINGS** (ticked) |
| Branch / worktree | `claude/crmst-security` @ `C:\Development\Animal_Shelter_crmst-security` |
| Dev server | not started; unit-tested |
| PR | see PR |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `7b2979049` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — structured-data blocks now really escape `<`, `>`, `&`, U+2028/9, and a login with no role belongs to no shelter
- [x] Files/areas touched listed — `src/lib/site/json-ld.ts`, `share.ts`, `adopt/PublicHeader.tsx`, two platform pages, `src/lib/auth/access-requests.ts`, `admin/security/actions.ts`, `access-requested/{page,actions}.tsx`, `src/lib/status/access-requests.ts`, `releases.ts`
- [x] Cards affected identified — none change; Admin on Settings → Security sees fewer roleless logins; the signed-out public sees the same pages
- [x] Anything explicitly **out of scope** written down — recording the host a login signed in on (needs a schema change), other CR findings

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current main this session; nothing to merge
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck exited 0 after 40s
=== gates: lint exited 0 after 488s
=== gates: test exited 0 after 314s
=== gates: build exited 0 after 955s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — unit tests: a script-ending name is escaped and the JSON parses back unchanged; only logins holding a role at the shelter are listed
- [ ] Data persists — n/a: no stored data changes
- [ ] Create / edit / delete all exercised — n/a: nothing created; actions on a roleless login now refuse as not found
- [ ] Empty state renders sensibly — n/a: Security's roleless list is simply empty; join requests render as before
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked — null shelter lists nobody; `>`, `&`, U+2028 and U+2029 covered by the escaping test

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Security page | lists only logins holding a role at its shelter | covered by `roleless-scope.test.mjs` |
| signed out | public pages | structured data escaped | covered by `json-ld.test.mjs` |

- [ ] Every login above tested — n/a: server-side filter proven by unit test with a fake admin client; no browser session driven
- [ ] A login that should not have access is blocked server-side — n/a: `userInActingShelter` now requires a role here; proven by reading, not driven

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no manual topic describes roleless logins on Security
- [ ] Translatable strings — n/a: no new strings (the Ask to join button and wording already exist)
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: not driven in a browser
- [ ] Network clean — n/a: not driven in a browser

## 6. Regression

- [x] The pages nearest the change still work — typecheck, lint and the build compile every changed page
- [ ] Shared file touched checked from a second page — n/a: shared libs covered by build and the test suite
- [x] **Every fault leaves a test** — `src/lib/site/json-ld.test.mjs` and `src/lib/auth/roleless-scope.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as `docs/decisions/2026-12-25-crmst-security.md`
- [ ] `README.md` still accurate — n/a: README does not describe either area
- [x] **Release notes.** An Admin-only line was added to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned — both tests were run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change covered at both edges — n/a: no banding change
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: gates block is pasted as run
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; code-only, revert the PR

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

### Manual verification

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: PR body links the plan
- [ ] Handed to the production release manager — pending: release

Result: pass

Release manager acknowledgement: pending: release
