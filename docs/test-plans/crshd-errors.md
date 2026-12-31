# Test plan: raw database error text (#crshd t6, CR-07)

## Header

| | |
|---|---|
| Feature | Staff no longer see raw database error text |
| Backlog item | `docs/backlog.md` → #crshd t6 |
| Branch / worktree | `claude/crshd-errors` @ `C:\\Development\\Animal_Shelter_crshd-errors` |
| Dev server | port 3002 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | ccebd2a85 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a failed database call shows plain words, not `error.message`, and a lint rule refuses the raw form
- [x] Files/areas touched listed: `src/lib/db-error-text.ts`, `db-error-rule.ts`, `eslint-rules/`, `eslint.config.mjs`, about 180 action, loader and page files under `src/`
- [x] Cards affected identified: none; no card, permission or database check changed. Every surface with a failed call is affected, signed-in and public
- [x] Out of scope: the Admin status checks, `src/lib/status/`, Google and Cloudflare API errors and cron results still show detail (`eslint.config.mjs` lists them)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one conflict in `releases.ts`, both notes kept)
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 61s
=== gates: lint exited 0 after 106s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 123s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: refused saves driven in headless Chrome on dev showed the plain message
- [ ] Data persists — n/a: the change only alters the words of a failure
- [ ] Create / edit / delete all exercised — n/a: no feature added; three refused writes driven (below)
- [ ] Empty state renders sensibly — n/a: no list added
- [x] Invalid input is rejected with a readable message: duplicate zone "Cat Zone" gave "That already exists." (and in Thai, "มีรายการนี้อยู่แล้ว"); maintenance cost 999999999999999 gave "Something went wrong … reference fc34d47d", and the server log held `[maintenance] ref fc34d47d` with code 22003 "numeric field overflow"
- [x] Boundary cases checked: `db-error-rule.test.mjs` covers our own refusals, Postgres wording and an error with no code

### Role access matrix

- [ ] Every login above tested — n/a: no access rule changed; driven as admin
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no navigation change
- [ ] Manual updated — n/a: nothing to explain to a user beyond the release note
- [x] Translatable strings go through the translation path: the words are the existing `common` and `refusals` entries; no new string
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: no client behaviour changed beyond the words of a failure
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] The pages nearest the change still work: zones, maintenance job edit and fixed outgoings loaded on dev; `next build` passes
- [x] Shared files checked: `labels.ts` callers typecheck and its test passes
- [x] **Every fault leaves a test.** `src/lib/db-error-rule.test.mjs`, and the lint rule `local/no-raw-error-message` fails the build of a new raw message
- [x] Nothing merged from `main` during `sync` was broken: gates above ran after it

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-31-crshd-cr07-database-error-text.md`
- [ ] `README.md` still accurate — n/a: it does not describe error messages
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the 529 sites are the lint rule's own count

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary band assertions — n/a: no band or threshold changed
- [ ] Evidence is the tool's own output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Production project line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup fresh — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position: redeploy the previous SHA; nothing in the database changed — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Some Admin-only status output still carries database text, on purpose | accepted |

## Left for manual verification

Nothing.

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: the release cut reads every plan

Result: pass with accepted defects
