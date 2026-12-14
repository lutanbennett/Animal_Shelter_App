# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Show a task's own id on the backlog page and in the terminal, instead of the position it holds today |
| Backlog item | `docs/backlog.md` → none: Lutan asked for it directly in chat, and it changes how the backlog is read rather than what it says |
| Branch / worktree | `claude/stable-task-ids` @ `C:\Development\Animal_Shelter_stable-task-ids` |
| Dev server | not started — the backlog page is a generated file, not a page the app serves |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/stable-task-ids` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Lutan, 2026-12-14: *"the numbering on the backlog page tasks is moving, a task id should remain with the task forever, even when it's closed"*, and then *"show the ids on the page instead of that ordering number, it confuses me"*. Every task now shows its stored id, done tasks included, and so does every `blocked by` reference
- [x] Files/areas touched listed — `scripts/lib/backlog-tasks.mjs` (`refLabel`), `scripts/gen-backlog.mjs` (the task list), `scripts/check-backlog-tasks.test.mjs` (the test that asserted the old behaviour), `CLAUDE.md` (the sentence describing it). No `src/`, no `worker/`, no migrations, and **no change to the data**: `docs/backlog-tasks.json` is untouched
- [x] Cards affected identified — none: the backlog page is a generated artifact outside the app, and nothing here touches a route, a page or a permission
- [x] Anything explicitly **out of scope** written down — it does not renumber, reorder or rewrite any task, and it does not change `resolveRef`'s matching, so a `blockedBy` written as `<item>.t<n>` resolves exactly as before. Only what is *displayed* changes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [x] Existing rows still read correctly after the change — the equivalent here is the data file, and it is deliberately untouched: the ids being displayed are the ones already stored. The page was regenerated from the real `docs/backlog-tasks.json` and every label matched a stored id
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration. Reverting the commit restores the old labels and loses nothing, since no data changed
- [ ] Production apply plan stated for the release manager — n/a: nothing to apply. The backlog page is published by hand from `scripts/gen-backlog.mjs`, not deployed

## 4. Functional checks

- [x] Happy path works end to end — the page was generated from the real data and the rendered HTML read back: **383 task labels, every one a `t<id>`, and zero bare positional numbers**
- [x] Data persists — nothing is written; `docs/backlog-tasks.json` is unchanged by this PR
- [ ] Create / edit / delete all exercised — n/a: a renderer, not an editor
- [x] Empty state renders sensibly — an item with no tasks still renders no task list at all, unchanged; the change is inside the per-task template and only runs when there are tasks
- [x] Invalid input is rejected with a readable message, not a crash — `refLabel` still returns the raw reference string when a `blockedBy` resolves to no task, so a dangling reference reads as what was written rather than throwing. `check-backlog-tasks` remains the thing that refuses a dangling reference
- [x] Boundary cases checked — two that matter and both were seen in the rendered output: a **done** task now carries its id where it previously showed nothing (170 of them), and ids that are **out of order or have gaps** (`t6 t7 t5`, `t11 t10`) display as stored rather than being renumbered, which is the whole point

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: a generated page, published to an artifact Lutan reads | unchanged | unchanged |

- [x] Every login above tested — n/a: nothing in the app changes
- [x] A login that should not have access is blocked server-side — n/a: nothing in the app changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page in the app
- [ ] Manual updated — n/a: the backlog page is read by Lutan, not by shelter users
- [ ] Translatable strings go through the translation path — n/a: the backlog page is English-only by nature
- [ ] Mobile viewport (375px) — n/a: the label replaces a shorter one in the same span; no layout rule changes
- [ ] Browser console clean — n/a: no scripts added or changed on the page
- [ ] Network clean — n/a: a static file

## 6. Regression

- [x] The pages nearest the change still work — the generated page was proved with the project's own three greps: `wfilter`, `data-wstate` and `class="nm"` all non-zero, with `class="nm"` equal to the open-item count. The filters and state chips are untouched
- [x] Any shared file touched — `scripts/lib/backlog-tasks.mjs` is shared by `gen-backlog.mjs`, `backlog-waiting.mjs` and `check-backlog-tasks.mjs`. All three were considered: the page and the waiting list both show `refLabel`, so both improve together, and the checker does not use it. `check-backlog-tasks` still passes on the real data
- [x] Nothing merged from `main` during `sync` was broken by this branch — the four gates ran after the sync and all exited 0

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no item. Lutan asked for this in chat while reading the page
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — no new file. The reasoning belongs where it is read: `CLAUDE.md`'s own description of task ids, which this PR corrects, and a comment in `refLabel` saying what it used to do and why it changed
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing in the app appears, moves or disappears. The backlog page is a generated artifact Lutan reads; no shelter user, Admin or product administrator sees it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The claim that drove the change was read from the code before touching it: `gen-backlog.mjs` kept its own counter `n` over open tasks only and emitted no number at all for a done task, and `refLabel`'s own comment said *"a stable id is shown as the position it has today"*. The claim that it is fixed was read from the rendered page, not from the diff

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed by this PR
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — n/a: nothing is deployed. The page is published by hand after a sync
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing is deployed
- [ ] Timezone-sensitive behaviour proved — n/a: no logic and no dates derived at runtime
- [x] **For a boundary or banding change, the assertions cover both edges** — the boundary here is done versus open, and both were checked on the rendered page: open tasks show their id, and done tasks show theirs where they previously showed none
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates line in section 2 is the run's own output, and the counts in section 4 were read out of the generated HTML
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: nothing is deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the commit restores the positional labels and nothing else; no data, schema or deployed artifact is involved. The published page would keep the new labels until the next publish, which is a page Lutan can regenerate at any time

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **important** | A done task showed **no identifier at all**, so a finished task could not be referred to from the page — the half of the complaint that is worse than the moving number | fixed: done tasks now carry their id |
| 2 | nit | The test covering this was named *"a stable id keeps pointing at the same task when one above it is ticked"* while asserting the label changed from `bbbbb.2` to `bbbbb.1` — the name described the intent and the assertions described the bug | fixed: it now asserts the label does not move, with a comment saying what changed and when |
| 3 | nit | `CLAUDE.md` told every session the page number *"is only a label and moves; never store it"*, which this change makes false | fixed in the same PR, with a warning that an older note saying `mlogo.2` is a position and may now point elsewhere |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the republished page reads the way Lutan expected — ids in place of the ordering number, and ids on finished tasks | the Lanna Care Backlog artifact, after the next publish |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the republished page, which is the only thing that settles whether it reads as he wanted

Manual verification by: pending: Lutan to read the republished backlog page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature: this PR deploys nothing, carries no migration, and changes nothing a shelter sees

Result: pass
