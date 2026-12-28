# Feature test plan

## Header

| | |
|---|---|
| Feature | The visiting vet card: a vet sees only their own clinic's animals |
| Backlog item | `docs/backlog.md` → `#vtmod` t4 |
| Branch / worktree | `claude/vtmod-card` @ `C:\Development\Animal_Shelter_vtmod-card` |
| Dev server | `http://localhost:3001` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | yes (`0652`) |
| Tested at SHA | 52512bb53 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a new Visiting vet card that shows a vet only the animals with a booked or completed visit at their clinic.
- [x] Files/areas touched listed: migration `0652`, `src/lib/permissions/`, `src/app/vet/`, `src/lib/vet/`, en and th dictionaries, the manual, check scripts, one harness.
- [x] Cards affected identified: only the new `visiting_vet`. No existing card changes. Admin sees an empty list unless linked to a doctor. Signed out is sent to sign-in.
- [x] Out of scope: the cross-shelter list with flags, search and filters (t5), the two-shelter test (t6), vets adding records (t7).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0. Run before a later clean sync that brought in backlog and documentation files only (the one file also changed here is `docs/backlog-tasks.json`, re-checked with `check-backlog-tasks`); CI runs the four gates on the pushed head.

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 220s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 342s
=== gates: test — npm test
=== gates: test exited 0 after 322s
=== gates: build — npm run build
=== gates: build exited 0 after 631s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and it is this batch's only one
- [ ] `apply-migrations.mjs --status` reviewed before applying — n/a: not run before applying; the dry run printed the one pending file, and `--status` was read afterwards
- [x] `apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`. The file was edited once after the first apply (type labels), run again on dev, and its recorded checksum updated with `--rerecord-checksum`
- [x] File is re-runnable (run twice on dev)
- [x] Existing rows still read correctly: the residents list and health schedule loaded on dev data
- [x] Constraints exercised against real rows in `supabase/harness/visiting_vet.sql` (rolled back, real `request.jwt.claims`): the vet gets exactly the adopted and the booked animal; not the cancelled-only, deceased or other clinic's; no rows from residents, suppliers, contacts, bills, placement, enclosure or medical tables; only the report and medical photo attachments, not a bill or shelter photo; anon can call nothing; leaving the clinic, losing the card, another shelter or no shelter header all give nothing; the vet, and a login with `clinics.doctors`, cannot change a login doctor's clinics
- [ ] Down-migration written — n/a: additive; the policy, functions and card rows can be dropped without anything else depending on them
- [x] Production apply plan stated: `0652` to production before the app is deployed, because `/vet` calls its functions

## 4. Functional checks

- [x] Happy path works end to end on dev: the card's tile, the list, one animal's page
- [ ] Data persists after reload — n/a: the screen is look only
- [ ] Create / edit / delete — n/a: the screen writes nothing
- [x] Empty state renders sensibly (Admin, who has no patients)
- [ ] Invalid input is rejected — n/a: no input on these pages
- [x] Boundary cases checked: deceased, cancelled only, adopted, a future booking, a doctor who has left the clinic, an animal with most details blank

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/vet` | empty list (not a linked doctor) | as expected |
| exactly `visiting_vet` | `/vet`, `/vet/[id]`, `/hub/residents` | its own clinic's animal only | as expected; `/residents`, `/contacts`, `/bills` went to `/no-access` |
| signed out | nothing | sent to sign-in | as expected for `/vet` and `/vet/[id]` |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (URL typed directly)

## 5. Cross-cutting

- [x] Menu: the card holder's Residents link goes to the hub, which lists only what the card opens
- [ ] Manual topic reads correctly at `/manual` — pending: the page was loaded and the topic is on it; its wording has not been read on screen
- [ ] Translatable strings go through the translation path — n/a: no translatable database text is added; page words are in the en and th dictionaries
- [x] Mobile viewport (375px): no sideways overflow on `/vet` or an animal's page
- [x] Browser console: the only errors were a 404 from `/api/pi-status`, which appears on every dev page
- [x] Network: no other 4xx/5xx on the feature's pages

## 6. Regression

- [x] Nearest pages load: `/hub/residents`, `/management`, `/management/health-schedule`, `/residents`, `/admin/who-does-what` (names the new card)
- [x] Shared files (manual, routes, dictionaries) checked by loading `/manual` and `/management`
- [ ] Every fault leaves a test — n/a: no fault is fixed; the new rules are covered by `supabase/harness/visiting_vet.sql`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item stays open for t5 to t7; task t4 is ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-28-visiting-vet-card.md`
- [x] `README.md` still accurate (it lists no cards)
- [x] **Release notes.** A line is in `unreleased`, tagged `visiting_vet`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured by the harness and the runs above

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing on these pages derives today's date
- [ ] Boundary or banding change — n/a: no banding rule changed
- [x] Evidence pasted is the tool's own output
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy target line matches production — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or variable exists — n/a: none added
- [x] The PR has a migration and code that reads it: apply `0652` to production before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Backup — n/a: additive only
- [x] Rollback position: deploy the previous build; `0652` is additive and safe to leave

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low, not from this change | `check-home-cards` fails for `share_explorer_views`: its tile cannot be opened by that card alone | for the planner to file |
| 2 | low, not from this change | `check-features-schema` fails on dev (14 features where 13 are expected, and its delete step errors) | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Read the Thai and English wording of the two pages, the card description and the manual topic | `/vet`, Who does what, `/manual` |
| 2 | Open a real medical photo and report as a vet (no Drive file was seeded on dev) | `/vet/[id]` |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, apart from what is marked pending or left below
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows above

Manual verification by: pending: the two rows under Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR body links to this file
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending
