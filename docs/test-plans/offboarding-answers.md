# Feature test plan

## Header

| | |
|---|---|
| Feature | The two offboarding answers that were Lutan's, recorded: never delete a leaving shelter's data (and say so), and keep their web address for good |
| Backlog item | `docs/backlog.md` → `#offbd` |
| Branch / worktree | `claude/offboarding-answers` @ `C:\Development\Animal_Shelter_offboarding-answers` |
| Dev server | n/a: documents only, nothing is served or rendered |
| PR | |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `db31eb443` — the commit the gates in section 2 ran against. The later commit on this branch adds a paragraph to `docs/decisions/2026-11-30-offboarding-a-shelter.md` and nothing else; no gate reads a file under `docs/`, and CI re-runs all four against the real head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the item's own text says what is left is two questions "both of which are promises to a departing customer rather than mechanisms"; Lutan answered both on 2026-12-01 and this PR records them
- [x] Files/areas touched listed — `docs/shelter-offboarding.md` (steps 3 and 9, and the opening note), `docs/decisions/2026-11-30-offboarding-a-shelter.md` (corrected in place), `docs/backlog.md` (`#offbd` ticked), this plan. **No code, no route, no `worker/`, no migration, no `src/`**
- [x] Cards affected identified — **none.** No card, page, button or database rule changes. The decisions change what a person does and what a customer is told
- [x] Anything explicitly **out of scope** written down — `product_admin_unmap_host` is left exactly as it is: the decision is that offboarding does not use it, not that it goes away. The `audit_log` trigger is not touched, weakened or given an exception, which is the premise of the retention answer rather than a side effect. `#sg4lz` (the schema piece this runbook's work found) is a separate item and is unaffected

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`Already up to date`)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 192s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 348s
=== gates: test — npm test
=== gates: test exited 0 after 101s
=== gates: build — npm run build
=== gates: build exited 0 after 657s
gates: typecheck=0 lint=0 test=0 build=0
```

**The timings are four to twenty times the usual** (typecheck 192s against 7s earlier today) because four streams were building on this machine at once. Load, not this change: every gate still exited 0, and nothing here is timed or benchmarked.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Whole section — n/a: no migration in this PR

## 4. Functional checks

- [ ] Whole section — n/a: there is no function here to exercise. The change is two recorded decisions and the words a person sends a departing customer. What could be checked by machine is checked in section 6 (the four backlog checks) and section 2
- [x] Invalid input is rejected with a readable message, not a crash — read as the edit guard rather than a UI one: the backlog edit was made by a script that refuses unless its anchor matches exactly once, the title stays within 320 characters and the item stays on one line. It passed all three; a wrong anchor would have stopped it rather than writing a mangled file

### Role access matrix

- [ ] Whole matrix — n/a: no page, no card, no HTTP surface. Nothing in this PR is reachable by any login

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: `src/lib/manual/` is for shelter users. This is an operator runbook for whoever closes a shelter's account, which is where the other offboarding steps already live
- [ ] Translatable strings — n/a: no app string changed. The customer wording in step 3 is written by a person in an email, not rendered by the app
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no browser surface
- [ ] Network clean — n/a: no browser surface

## 6. Regression

- [x] The pages nearest the change still work — read as the checks nearest it: all four backlog checks pass on the edited file (`sections`, `ids`, `titles`, `waiting`: 41 open items, 1347 ids unique, every title within 320 characters, each open item tagged and named)
- [x] Any shared file touched checked from a second, unrelated page — `docs/backlog.md` is the shared file, and it is checked by the four scripts above rather than by reading, which is the stronger of the two readings available for a file nothing renders
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported `Already up to date`, so nothing was merged in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#offbd` ticked, with the two answers and the reasoning written into the item so it reads correctly without its last paragraph
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — **no new file on purpose.** `2026-11-30-offboarding-a-shelter.md` already posed both questions and named them as his; a second file would leave the first reading as pending, which is the exact fault `CLAUDE.md` describes under *Answering a decision*. It is corrected in place instead, including the superseded question kept with a marker because it states the alternatives he weighed
- [x] `README.md` still accurate — unchanged and still correct; it does not describe offboarding
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator would see appear, move or disappear. No page, tile, setting or screen changes: the PR is an operator runbook, a decision file and a backlog tick. The behaviour both answers describe — closing deletes nothing, and a closed shelter's address goes on answering *this shelter is closed* — is what the system already does today, and neither answer changes a line of it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The one factual claim load-bearing for the retention answer — that `audit_log` cannot be deleted — was read from `supabase/migrations/0121_audit_log.sql`, which creates a `before update or delete` trigger on the table, and confirmed by grepping every later migration and every script for anything that drops or disables it: nothing does. It was put to Lutan as a fact before he chose, not afterwards as a caveat

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: the release manager
- [ ] Deployed SHA matches the tested SHA — deferred: the release manager

### On the deployed build

- [ ] Deployed to test — n/a: documents only; nothing in this PR is built, served or deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no served surface
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here reads a clock
- [ ] Boundary or banding change covers both edges — n/a: no threshold, band or cutoff
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the backlog check results in section 6 are what the four scripts printed
- [ ] Public pages re-checked after a cache purge — n/a: no public surface

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy in this change
- [ ] `strip-baked-env` seen — n/a: no deploy in this change
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Whole section — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — revert the commit. Nothing here runs, so there is no runtime state to put back and no migration to undo. What a revert would **not** undo is anything already said to a customer on the strength of step 3's now-approved wording

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The runbook's opening pointed readers at "the two answers still waiting on Lutan", so correcting only steps 3 and 9 would have left the front of the document contradicting its own body — the fault `CLAUDE.md` describes as a superseded block being read from the tail | fixed — the opening now says plainly that nothing in the runbook waits on an answer |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| ~~1~~ | ~~That the customer wording in step 3 is what Lutan wants sent in his name.~~ **DONE 2026-12-01:** the paragraph was put in front of him in full, with the two words I thought he might want changed named explicitly ("history log" and "database file"), and he answered *"Wording is fine for the leaving shelter"*. Nothing is left in this table | `docs/shelter-offboarding.md`, step 3 |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — row 1 was the only one, and Lutan read the wording and approved it

Manual verification by: Lutan — read step 3's wording in full and answered "Wording is fine for the leaving shelter"; confirmed in chat, line written by Claude at his request  Date: 2026-12-01

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing here is deployed; the next release carries the documents with it

Result: pass
