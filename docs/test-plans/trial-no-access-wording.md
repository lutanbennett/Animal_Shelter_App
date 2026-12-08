# Test plan: no-access wording and shelter lister

## Header

| | |
|---|---|
| Feature | `/no-access` wording for two readers; read-only shelter lister |
| Backlog item | `docs/backlog.md` → `#sndpt` (two slices; the item stays open) |
| Branch / worktree | `claude/trial-no-access-wording` @ `C:\Development\Animal_Shelter_trial-no-access-wording` |
| Dev server | `http://localhost:3011` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 095cdbdcc |

## 1. Scope and risk

- [x] One sentence: the no-access page says something true to a login whose cards open nothing, and a new read-only script lists shelters
- [x] Touched: `src/app/no-access/page.tsx`, both dictionaries, `src/lib/releases.ts`, `scripts/list-shelters.mjs`, docs
- [x] Cards affected: none; the page chooses its words by whether the login's cards open anything
- [x] Out of scope: the Google sign-in on trial-1, the production run of the lister, the sign-in page's message

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with all four gates at 0

```
=== gates: typecheck exited 0 after 90s
=== gates: lint exited 0 after 174s
=== gates: test exited 0 after 79s
=== gates: build exited 0 after 253s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: both wordings read on screen in English and Thai
- [ ] Data persists — n/a: the page saves nothing
- [ ] Create / edit / delete — n/a: the page has no actions
- [x] Empty state: the login with nothing to open is the empty case, and shows Sign out and no Home button
- [x] Invalid input: the lister refuses `--apply` with exit 2 and does nothing
- [ ] Boundary cases — n/a: fixed text, no input fields

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| no cards, website off (`public_viewer` dev login) | `/` goes to `/no-access` | "nothing to open yet", no Home, Sign out | as expected, EN and TH |
| exactly `record_weight` | `/admin/diets` goes to `/no-access` | "no access to this page", Home | as expected, EN and TH |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (`/admin/diets` redirected)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no menu change
- [ ] Manual — n/a: the manual does not quote this page's words
- [ ] Translation path — n/a: interface strings, not shelter content
- [ ] Mobile viewport — n/a: one heading and paragraph in the existing wrapping layout; viewed at 1024px only
- [ ] Browser console — n/a: not captured; text-only change
- [ ] Network — n/a: no new requests

## 6. Regression

- [x] Nearest pages: both redirects into `/no-access` still land there
- [ ] Shared file from a second page — n/a: only new dictionary keys and the no-access block changed
- [x] Nothing merged from `main` during `sync` overlaps these files

## 7. Documentation

- [ ] Backlog item ticked — n/a: two slices of a larger item; noted and left open
- [x] Decision file added
- [ ] README — n/a: nothing in it describes this page or lists scripts like this one
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured or say they were read from code and not driven

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing reads a date
- [ ] Band edges — n/a: no threshold changed
- [x] Evidence pasted is the tool's own output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: text and an unshipped script; the ordinary redeploy of the previous commit covers it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | A backlog date edit first landed on the item above (`#slow5`) | fixed before the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new Thai reads naturally | `/no-access`, language set to ไทย |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [ ] The manual list above was checked by a person — pending: a Thai read of the new strings

Manual verification by: pending: a Thai read of the new strings

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: it is a file in the PR's own diff
- [ ] Handed to the production release manager — n/a: happens at release time, after this PR

Result: pass

Release manager acknowledgement: pending: release time
