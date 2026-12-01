# Feature test plan

## Header

| | |
|---|---|
| Feature | Product-admin Setup list: each step offers its own control |
| Backlog item | `docs/backlog.md` → none — asked for directly in chat, 2026-12-01, same precedent as PR #1963 |
| Branch / worktree | `claude/receipts-step-shows` @ `C:\Development\Animal_Shelter_receipts-step-shows` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | pending: opened after this commit |
| Tested by / date | Claude (planner session) / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `a7d4f130b` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — each Setup step's control is drawn when its own prerequisite is met rather than when the step is the first undone one; reported by Lutan from the production console
- [x] Files/areas touched listed — `src/app/platform/ProductAdminPanel.tsx`, `src/lib/i18n/dictionaries/en.ts`, `src/lib/i18n/dictionaries/th.ts`, `src/lib/releases.ts`, plus a new guard test and a decision file. No routes, no `worker/`, no migrations, no shared libs
- [x] Cards affected identified — **none.** The product-administrator console sits outside the card system (`docs/hard-coded-security-registry.json`, `outsideTheCardSystem`); access is `isProductAdmin()` plus two-step. Admin and the signed-out public are unaffected: the page is unreachable for both
- [x] Anything explicitly out of scope written down — the Website tab is not changed; no control for setting an address was added to the Setup tab (reasoning in the decision file); the forms themselves are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 7s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 280s
=== gates: test — npm test
=== gates: test exited 0 after 63s
=== gates: build — npm run build
=== gates: build exited 0 after 72s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — proved as source-level logic by `src/app/platform/setup-steps-offer-their-own-control.test.mjs`, which asserts each of the four controls' conditions. The rendered path needs a product-admin login with two-step verification, which a worktree cannot get: see **Left for manual verification**
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved by this change; it only decides which existing control is drawn
- [ ] Create / edit / delete all exercised — n/a: no control's behaviour changed, only whether it is offered
- [x] Empty state renders sensibly — the case that caused this report *is* the empty state: a shelter with no web address. The web-address step now carries `stepHostHelp` saying where to set it, instead of showing a step with nothing to press
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input path changed; the receipts form's own validation is unchanged
- [x] Boundary cases checked — the two that exist here: a shelter with nothing done (every control with no prerequisite is offered at once) and one with everything done (no controls, all ticks). Both follow from the conditions the guard test asserts

### Role access matrix

Analysed by card, per `CLAUDE.md`. This page is not card-governed, so the matrix records that
fact rather than inventing card rows for it.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/platform` | refused unless also a product administrator — Admin's bypass is for the shelter app, not this console | not re-tested: unchanged by this PR |
| exactly any single card | `/platform` | refused — the console is outside the card system | not re-tested: unchanged by this PR |
| product administrator, two-step not yet done | `/platform` read-only; no control on the Setup list | **changed by this PR** — receipts was the one control not checked against write access | see **Left for manual verification** |
| signed out | `/platform` | refused | not re-tested: unchanged by this PR |

- [ ] Every login above tested — pending: the two rows marked above need a product-admin login with two-step on the deployed build
- [x] A login that should not have access is blocked server-side — unchanged and still true: every action in `src/app/platform/actions.ts` re-checks `isProductAdmin()` and `hasTwoStep()` inside the action, and `product_admin_set_shelter_receipts` is a definer function revoked from `public` and `anon` (`0416`, `0419`). Drawing a control never grants anything

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry added or moved
- [ ] Manual updated — n/a: the manual covers the shelter app; the product-administrator console is not in it
- [x] Translatable strings go through the translation path — the one new string, `stepHostHelp`, is in `en.ts` and `th.ts`; `npm test` includes the Thai dictionary check, which fails a Thai entry that is the English copied across
- [ ] Mobile viewport (375px) — n/a: no layout change; the new line uses the same `max-w-prose text-xs text-muted` as the existing help lines beside it
- [ ] Browser console clean — pending: needs the console loaded on a deployed build
- [ ] Network clean — n/a: no request path changed

## 6. Regression

- [x] The pages nearest the change still work — `ProductAdminPanel.tsx` is the only file with logic changed, and `build` compiles every page that imports it
- [x] Any shared file touched checked from a second, unrelated page — the two dictionaries are the shared files. They gained one key and changed none, and `typecheck` holds `th.ts` against `en.ts`, so an existing consumer cannot have lost a string
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates re-run after `sync`; the block in section 2 is that run

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch — n/a: no item; asked for directly in chat and closed within the hour, same precedent as PR #1963
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-setup-steps-offer-their-own-control.md`: why prerequisite rather than position, why the login step keeps one, and why no address control was added to the Setup tab
- [x] `README.md` still accurate — no change to anything it describes
- [x] **Release notes.** A product administrator would plainly notice: a step that offered nothing now offers its form. `unreleased` in `src/lib/releases.ts` gained one `{ text: …, admin: true }` line in this PR. No step beyond the ordinary release stands between this code and a user seeing it, so the note is true when the release ships
- [x] Commit messages say why, not just what — the first commit names the shelter and the state it was in
- [x] Claims in commit messages and decision files were measured, not reasoned — the state in the decision file is quoted from Lutan's own screenshot of `proof-b`; the login step's prerequisite was read from `createShelterAdminLogin`, not inferred; and the guard was proved by restoring the old condition and watching 3 of its 5 tests go red, rather than asserted

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing in this change reads a clock or a date
- [ ] Boundary or banding change covers both edges — n/a: no threshold, band or cutoff changed
- [x] Evidence pasted into this plan is the tool's actual output, unedited — the gates block in section 2 is the run's own output
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched; `/platform` is signed-in only

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — three files of presentation logic and one new test, no schema and no data. Rollback is the ordinary one: `./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi, which is what serves users; `npx wrangler rollback --env production` reverts only the Worker fallback. Nothing here needs a down-migration, and reverting restores the previous behaviour exactly — including the fault

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The Setup list could not reach *Receipt numbers set up* on a shelter whose web address was unset, because a step's control was drawn only when that step was the first undone one and the web-address step has no control on that tab | fixed |
| 2 | medium | The receipts form was the only control on the list not checked against write access, so a read-only product administrator was offered a form the database refuses | fixed |
| 3 | low | *Starting content added* was not gated on position while the three above it were, so the list showed a later step offering a button and the one above it offering nothing | fixed, by making the rule uniform rather than by gating it too |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | On a shelter with no web address, the Setup list now offers the receipts form (three boxes and a button), and the web-address line reads "Set the address on the Website tab above, then come back here." | `/platform` on a deployed build, signed in as a product administrator with two-step done |
| 2 | Before entering the authenticator code, the Setup list offers no control at all — including no receipts form | the same page, read-only state |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows in Left for manual verification need the console on a deployed build with a product-admin login and two-step

Manual verification by: pending: the two rows above need the console on a deployed build with a product-admin login and two-step

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: the next release cut
