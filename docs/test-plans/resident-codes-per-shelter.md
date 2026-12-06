# Feature test plan

## Header

| | |
|---|---|
| Feature | Resident codes numbered per shelter |
| Backlog item | `docs/backlog.md` → #rcode |
| Branch / worktree | `claude/resident-codes-per-shelter` @ `C:\Development\Animal_Shelter_resident-codes-per-shelter` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see the PR for this branch |
| Tested by / date | Claude, 2026-12-06 |
| Carries a migration? | yes |
| Tested at SHA | 695acd51e |

## 1. Scope and risk

- [x] Change is described in one sentence: each shelter's resident codes count from R-0001 on their own counter and no longer truncate past R-9999
- [x] Files/areas touched: `supabase/migrations/0492_resident_codes_per_shelter.sql`, two harnesses, a decision file, backlog tick; no app code changed
- [x] Cards affected: none; admin and the public unaffected, no card or permission touched
- [x] Out of scope: dropping the old sequence (left in place on purpose), any prefix letters

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with the gates line:

```
=== gates: typecheck exited 0 after 158s
=== gates: lint exited 0 after 242s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 412s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0492 over 0491), checked by `check-migration-numbers.mjs`
- [x] `--status` reviewed before applying (492 applied, 1 pending)
- [x] `--dry-run` reviewed
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists`, `or replace`, `drop … if exists`, seed uses `greatest`)
- [x] Existing rows still read correctly: the harness asserts no counter sits at or below an existing code, 73 coded rows unchanged
- [x] Harness `supabase/harness/0492_resident_codes_per_shelter.sql` asserts: new shelter's first resident is R-0001; two shelters hold R-0001 at once; R-9999 then R-10000 then R-10001; a hand-set code is skipped; and the scoping harness asserts anon reads only its own shelter's card
- [x] Down-migration: not needed, undo is stated in the file header (re-run 0045's default, drop the trigger)
- [ ] Production apply plan — pending: the release applies 0492 to production (`dbkodyyxxhtygxcxmfcu`) with the normal runner; production was 492 applied, 0 pending on 2026-12-06

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, the trigger is exercised by the harness
- [ ] Data persists — n/a: no UI surface, the harness reads the rows back
- [ ] Create / edit / delete all exercised — n/a: only create changes (trigger on insert)
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no input; a nonexistent shelter raises a readable error
- [ ] Boundary cases checked — n/a: the 9,999 to 10,000 boundary is the harness case above

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| anon with header | public card by code | own shelter only | pass (harness) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no new access; anon with no header read zero rows in the harness

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: nothing a user sees changes
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no app code changed; readers were read and found length-agnostic
- [ ] Shared file touched checked from a second page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-06-resident-codes-per-shelter.md`
- [ ] `README.md` still accurate — n/a: README does not describe code numbering
- [ ] **Release notes.** — n/a: nobody sees this until a shelter's ten-thousandth animal; it is a correctness fix to a code nobody has yet hit
- [x] Commit messages say why, not just what
- [x] Claims were measured: lpad truncation, scoping and the harness results were all run on dev

## 8. Pre-production gate

- [ ] Production migration applied — deferred: release manager
- [ ] Deployed build smoke-tested — deferred: release manager

## Defects

None.

## Sign-off

Automated checks by: Claude  Date: 2026-12-06
Manual verification by: n/a: no UI surface, nothing to look at

Result: pass
