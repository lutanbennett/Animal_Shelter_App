# Feature test plan

## Header

| | |
|---|---|
| Feature | Settings says when each Google account was connected; revocation sentence corrected; publishing status recorded |
| Backlog item | `docs/backlog.md` → `#clmod` |
| Branch / worktree | `claude/calendar-custody-correct` @ `C:\Development\Animal_Shelter_calendar-custody-correct` |
| Dev server | `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 8b51f6a8b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/admin/` status lines, `src/lib/google/`, the two connect and two move scripts, dictionaries, security registry, docs
- [x] Cards affected identified: none; the lines are Admin only, which holds no card; the signed-out public is unaffected
- [x] Out of scope: keeping the replaced account's email (needs a column), moving or reconnecting any account

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four gates exit 0

```
=== gates: typecheck exited 0 after 19s
=== gates: lint exited 0 after 89s
=== gates: test exited 0 after 54s
=== gates: build exited 0 after 59s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path: a row whose two timestamps match shows "This account was connected on 5 Dec 2026"
- [x] Data persists: read from the database on each page load
- [ ] Create / edit / delete — n/a: read-only text; the write change is two timestamps on a connect
- [x] Empty state: a shelter with no credentials row draws no extra line
- [ ] Invalid input — n/a: no input
- [x] Boundary: a row with timestamps apart (made before this change) shows "not recorded"; also a unit test
- [ ] A real Google connect through the screen — pending: the next time an account is connected, the date should appear

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin` | status lines | shown |
| exactly `website_photos` | `/admin` | refused | redirected to /no-access |
| signed out | `/admin` | sign-in | not re-tested, page guard unchanged |

- [x] Logins with Admin and with one card tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual — n/a: the manual does not describe the individual status lines this adds to
- [ ] Translations screen — n/a: fixed interface text added to both dictionaries; Thai is machine-written by Claude
- [x] Mobile viewport (375px) — no overflow
- [x] Browser console clean on `/admin`
- [ ] Network — n/a: server-rendered text, no new browser requests

## 6. Regression

- [x] `/admin` still shows the Drive line, Connect buttons and tiles
- [ ] Shared files from a second page — n/a: only new dictionary keys and a release line were added
- [x] Nothing merged from `main` was broken (only backlog files came in)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-08-say-when-a-google-account-was-connected.md`
- [x] `README.md` still accurate
- [x] **Release notes.** An `admin: true` line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the health check rewriting `updated_at` was read in code and seen on dev's row; the backup token facts were read on the Pi

## 8. Pre-production gate

- [ ] Tested build, deployed build and deploy safety — deferred: release manager
- [ ] Rollback: `git revert` of the merge; no schema to undo — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | build | the first gates run failed lint: the new service-role file was not on the allow-list | fixed |

## Left for manual verification

| What | Why |
|---|---|
| Thai wording of the three new sentences | needs a Thai reader |

## Sign-off

Automated checks by: Claude  Date: 2026-12-08
Manual verification by: pending: Thai wording and the next real connect

Result: pass
