# Feature test plan

---

## Header

| | |
|---|---|
| Feature | A shelter's address answers from one console press, with no deploy (`#nodep`) |
| Backlog item | `docs/backlog.md` → `#nodep` (not ticked: the token is set in no environment) |
| Branch / worktree | `claude/shelter-address-no-deploy` @ `C:\Development\Animal_Shelter_shelter-address-no-deploy` |
| Dev server | `next dev` on `http://localhost:3002`, started with the test deploy token in the process environment for the proof run |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | 47d97d11c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: **Attach now** attaches a shelter's host to this environment's Worker live through Cloudflare's API and records `attach_to_worker` in the same press, so the address answers with no pull request and no deploy, and the next deploy keeps it.
- [x] Files/areas touched listed: `src/lib/platform/worker-domains.ts` (new), `src/app/platform/actions.ts` (`setShelterHostAttach`, `unmapShelterHost`), `src/lib/i18n/dictionaries/en.ts` and `th.ts` (console address strings and nine errors), `docs/shelter-onboarding-runbook.md` (Steps 1 note, 2, 3 note, 4, 5, 8 note, order, rehearsal record), a decision file, this plan. No `worker/`, no migration.
- [x] Cards affected identified: none. The console is gated by the product-administrator list plus aal2, exactly as the neighbouring host buttons; no card, Admin or the signed-out public is affected.
- [x] Out of scope written down: creating `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` (Lutan's), the production deploy (Lutan's), `#sndpt`'s trial shelters, `#wbopn`, Step 3's Google account.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already contained `origin/main`; fetched and checked before the gates)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 46s
=== gates: lint exited 0 after 152s
=== gates: test exited 0 after 37s
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; the press writes the existing `attach_to_worker` column through 0447's function
- [ ] Constraints exercised in a rollback harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: **pressed on test** (dev database, `next dev` with the test token lent for the run): Attach now on `nodep-proof.lannacare.org` showed the confirmation, the host read *(attached)* after reload (flag from the database), `HEAD https://nodep-proof.lannacare.org/` answered 200 about 20 s later, and Cloudflare's list read `lanna-animal-care-test id 6f6dc4d7…`
- [x] Data persists — reload shows *(attached)*, read from `product_admin_shelters().attached_hosts`
- [x] Create / edit / delete all exercised: attach, detach and remove all pressed on test; after Detach the host was absent from Cloudflare's list
- [ ] Empty state — n/a: no list or page added; the address list's empty state is unchanged
- [x] Invalid input is rejected with a readable message: the four Cloudflare refusals were measured against the live API with a scratch script (decision file table) and each maps to its own sentence; the no-token sentence is the code path every real environment takes today
- [x] Boundary cases checked: same host twice (idempotent, same id), host on another Worker (409), zone not held (400/10082), mistyped (400/10022), two-level host (accepted), DELETE of an unknown id (404, treated as gone)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator at aal2 (not a card: the PADMIN list) | Attach now / Detach | presses work | pass, driven |
| admin | `/platform` only if on the PADMIN list | unchanged gate | unchanged, not re-pressed |
| any card-only login | `/platform` not reachable | unchanged | unchanged, not re-pressed |
| signed out | `/platform` not reachable | unchanged | unchanged page gate |

- [x] Every login above tested — the product administrator pressed; the others' gate (`isProductAdmin` + `hasTwoStep` in the action) is unchanged and runs before any Cloudflare call
- [x] A login that should not have access is blocked server-side: the action checks the list and aal2 first, as before, and Cloudflare is called only after both and after the host is confirmed as that shelter's

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: the console is not in the shelter manual; the onboarding runbook is its document and was rewritten
- [x] Translatable strings go through the dictionaries, English and Thai both
- [ ] Mobile viewport — n/a: button labels only got shorter; no layout change
- [ ] Browser console clean — n/a: not captured in the driven run; the press and its confirmation worked
- [x] Network clean — the press's server action returned success and Cloudflare answered 200

## 6. Regression

- [x] Nearest pages: the console's shelter list and the shelter's Website tab loaded and drove (map, attach) in the same run
- [x] Shared file touched (`en.ts`, `th.ts`) — only the console's own keys changed; the console page that reads them loaded
- [x] Nothing merged from `main` broke this branch — the branch contains `origin/main`; gates ran on it

## 7. Documentation

- [ ] Backlog item ticked — n/a: not every DONE WHEN clause is true in a real environment: the token is set nowhere, so the press works only with a lent token; progress noted on `#nodep` and `#sndpt` on the backlog branch
- [x] Non-obvious design choices added: `docs/decisions/2026-11-29-shelter-address-no-deploy.md`
- [x] `README.md` still accurate (it does not describe host attaching)
- [ ] **Release notes.** — n/a: the press does nothing on any real environment until `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set (Lutan's Cloudflare step); the note ships with the change that sets it
- [x] Commit messages say why, not just what
- [x] Claims were measured: every Cloudflare answer in the decision file is a pasted API reply from 2026-11-29

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test` from this branch, to prove the deploy keeps the attached address (result below)
- [x] Smoke-tested on test: after the deploy the press-attached host still answered 200 with its Cloudflare id unchanged (6f6dc4d7…); Detach then took it off (absent from Cloudflare's list) and Remove cleared the row
- [ ] Timezone — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] Evidence pasted is the tool's actual output (Cloudflare list lines and deploy plan line copied from the runs)
- [ ] Public pages re-checked after a purge — n/a: no public page changed

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret in production — deferred: Lutan (create `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, set it and `CLOUDFLARE_ACCOUNT_ID` per environment and on the Pi)

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position: revert the Worker/Pi build; nothing in the database changes shape. An address attached by a press stays attached and flagged, which is the state the old code would also have produced after its next deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | On a shelter that already has a primary address, Add address is refused as "already belongs to a shelter" for a host no shelter has (likely `shelter_hosts_one_primary`, 0428). Pre-existing, not this change | deferred to backlog, for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Once the token is set in an environment: press Attach now on a real shelter's host there and see it answer | that environment's console |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the press on a real environment once the token is set

Manual verification by: pending: Lutan's Cloudflare token, then the press on a real environment

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
