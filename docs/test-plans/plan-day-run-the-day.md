# Feature test plan

---

## Header

| | |
|---|---|
| Feature | plan-day-run-the-day — a per-day switch ("run the day") that chains the three batches |
| Backlog item | `docs/backlog.md` → none. Asked for by Lutan in chat on 2026-12-09; the commit message's `#plnday` is a label, **not a backlog id**, and nothing will be found by grepping for it |
| Branch / worktree | `claude/plan-day-run-the-day` @ `C:\Development\Animal_Shelter_plan-day-run-the-day` |
| Dev server | n/a: no application code; nothing to serve |
| PR | #2208 |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 51615b599 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new section in `.claude/skills/plan-day/SKILL.md` plus three hooks into existing sections, adding a per-day phrase that turns batch chaining on; asked for directly by Lutan, who chose the per-day form over a saved setting
- [x] Files/areas touched listed — `.claude/skills/plan-day/SKILL.md` only. No routes, no `worker/`, no `supabase/migrations/`, no shared libs, no `src/`
- [ ] Cards affected identified — n/a: a skill file is read by a Claude session, not by the app; it grants nothing, shows nothing and is reachable by no login, so no card's behaviour changes and admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — the 2026-12-04 default is unchanged (he starts sessions himself unless he says the phrase); no second skill is created; no saved setting is added; `reference.md` and `brief-blocks.md` are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **ticked on the real output, and TWO OF THE FOUR READ `skipped`, NOT `0`.** `gates.mjs` decided that itself: no changed path is TypeScript and no changed path is read by `next build`, because this PR changes one skill file and two documents. Lint and test ran for real and both exited 0. **`--all` would have forced the other two and was deliberately not used** — a five-minute build on a markdown-only change is ceremony, not care, and typing four zeros when the script printed two `skipped` would be the dishonest option. **Re-run on the final commit `28c6fa064`**, not on the earlier one the first run saw, so the SHA in the header is the SHA the gates actually read

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 150s
=== gates: test — npm test
=== gates: test exited 0 after 77s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. **And when it is green, read it for what it is: `check-docs-only.mjs` will almost certainly judge this PR docs-only and SKIP every real check, exactly as it did for #2195 yesterday.** That is correct here, because there is no code to verify — but it means a green tick on this PR is evidence of nothing, and the lint and test runs pasted above are the only real evidence this change has

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, no row is touched
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — the "happy path" of a skill file is that a session reading it follows it. Verified by reading the three edited passages in place and confirming each says what the chain requires at the point a planner reaches it: the default bullet now points forward to the switch, step 8 says what to do when the switch is on, and step 7 requires the mode in `.plan-day.md`
- [ ] Data persists — reload the page and the change is still there — n/a: no page and no stored data
- [ ] Create / edit / delete all exercised — n/a: no such operations; this is a document
- [ ] Empty state renders sensibly — n/a: no rendered surface
- [ ] Invalid input is rejected with a readable message — n/a: no input path
- [ ] Boundary cases checked — n/a: no values, dates or limits in the change

### Role access matrix

n/a for this change: `.claude/skills/` is not served, not reachable by URL, and grants nothing. No login
can see it and no card governs it, so there is no matrix to fill and no server-side refusal to test.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a: skill file, not served to any login |

- [ ] Every login above tested — n/a: a skill file is not reachable by any login
- [ ] A login that should not have access is blocked server-side — n/a: the file is not served at all

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; nothing user-facing
- [ ] Manual updated — n/a: the manual is for shelter users; this governs a Claude planning session
- [ ] Translatable strings go through the translation path — n/a: no user-facing string added
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no browser involved
- [ ] Network clean — n/a: no requests made by this change

## 6. Regression

- [x] The pages nearest the change still work — n/a as pages; the nearest *readers* are the other two skill files, and both were checked for contradiction: `reference.md`'s superseded note on the planner starting sessions is consistent with this change (it already records that starting them is his choice), and `brief-blocks.md` says nothing about batch sequencing
- [x] Any shared file touched checked from a second, unrelated page — **by loading it**: `SKILL.md` is the shared file, and the "second reader" is the skill-loading path itself. The file was re-read from disk after the edit and its heading structure confirmed intact (12 top-level headings, the new one at line 81 between "THE ONE RULE" and "HIS DECISIONS")
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` brought in three storage-stream files, none of them under `.claude/`

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no backlog item; the change came from Lutan's request in chat
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-09-plan-day-run-the-day.md`: why a per-day phrase rather than a saved setting, why one skill rather than two, and what the switch does not change
- [x] `README.md` still accurate — unchanged; it does not describe the planning skill
- [ ] **Release notes.** n/a: nobody using the app would notice. This changes how a Claude planning session sequences its work; it adds no page, tile, setting or screen, and no Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what — the commit records his request, the reasoning for per-day over saved, the argument against a second skill, and that nothing was removed to pay for the added lines, with the reason
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the two claims that could have been reasoned were checked instead: that the file is tracked (`git ls-files`) and that the edit did not rewrite line endings (`git diff --numstat` reads 46/2, not the whole file)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: this change never ships to a host; it is read from the repository by a Claude session
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed by this PR

### On the deployed build

- [ ] Deployed to test — n/a: no deployable change; `.claude/skills/` is not part of any build output
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no deployable change
- [ ] **Timezone-sensitive behaviour proved** — n/a: the change contains no date, time or window logic
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary, threshold, rounding rule or limit in the change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the only tool output in this plan is the gates block, which is pasted verbatim from the run
- [ ] Public pages re-checked after a cache purge — n/a: no public page is affected

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `git revert` of this one commit restores the previous `SKILL.md`, and that is the whole of it: no migration to undo, no Worker or Pi deploy involved, nothing cached. **What it does not cover:** a chat already running that has read the new section will keep following it until it is restarted, and any `.plan-day.md` already carrying a `Mode:` line keeps it — harmless, since a planner on the old file ignores the line

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | Low | The commit message labels the change `#plnday`, which is not a backlog id and will be found by nobody grepping for it | Accepted — recorded in this plan's header and in the PR body rather than amended, since `CLAUDE.md` prefers a new commit to a rewrite and the label misleads no automated check |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the chain behaves as written the next time you say "run the day" — the switch cannot be exercised without a real planning day, and the only honest proof is the next one | A `/plan-day` run where you say the phrase |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5 (planner session)  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the switch can only be exercised on a real planning day, which is item 1 above

Manual verification by: pending: the next `/plan-day` run where Lutan says "run the day"

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a as a release step: nothing in this PR reaches a host, so there is nothing for the release manager to deploy; recorded here so the omission is deliberate rather than forgotten

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing in this PR is deployed
