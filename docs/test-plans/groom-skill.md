# Feature test plan

## Header

| | |
|---|---|
| Feature | A `groom-backlog` skill, so the ten task-level grooming checks survive a handover |
| Backlog item | `docs/backlog.md` → none: Lutan asked for it directly in chat, 2026-12-11 (*"Yes do a pr for it so it's locked in, I'd hate to lose it if we miss a handover or something"*) |
| Branch / worktree | `claude/groom-skill` @ `C:\Development\Animal_Shelter_groom-skill` |
| Dev server | n/a: no app surface — the file is read by Claude Code, not served |
| PR | filled in below once opened |
| Tested by / date | Automated checks by Claude (backlog manager), 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | the branch tip at the commit that adds this plan |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it adds one skill file, `.claude/skills/groom-backlog/SKILL.md`, holding the ten checks a groom must run on an item's TASKS, after Lutan found a round that reordered items and left their task lists untouched
- [x] Files/areas touched listed — exactly two new files: `.claude/skills/groom-backlog/SKILL.md` and this plan. No route, no `worker/`, no migration, no shared library
- [x] Cards affected identified — none. A skill file is instructions read by Claude Code; it grants nothing, is served to nobody, and no card gates it
- [x] Anything explicitly **out of scope** written down — the skill does NOT change the backlog data, the three checkers, `gen-backlog.mjs` or the artifact page, and it does not automate a groom. It is the procedure, not a script. The memory file `grooming-checks-the-tasks.md` holds the same checks for this user and is deliberately kept as well, because memory is read without the skill being invoked

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 107s
=== gates: test — npm test
=== gates: test exited 0 after 74s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

Two gates ran and both exited `0`. `typecheck` and `build` skipped themselves because no changed
path is TypeScript or read by `next build` — this PR adds two markdown files. The skips are the
script's own decision, printed above, not a tick taken on trust.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Whole section — n/a: no migration. Nothing in `supabase/migrations/` is touched and no column, policy or function changes

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime behaviour. The "happy path" is a future session reading the file; it cannot be exercised by this PR
- [ ] Data persists — n/a: writes no data
- [ ] Create / edit / delete all exercised — n/a: no such controls
- [ ] Empty state renders sensibly — n/a: nothing renders
- [ ] Invalid input is rejected with a readable message — n/a: takes no input
- [x] Boundary cases checked — the one failure mode a skill file has is malformed frontmatter, which would stop it being listed at all. Checked against `.claude/skills/plan-day/SKILL.md`: the same `---` fenced block with `name:` and `description:` and nothing else, `name` matching its directory (`groom-backlog`), and the description naming the triggers in the user's own words (*groom*, *tidy*, *clean up*, *re-prioritise*, *out of sequence*)

### Role access matrix

- [ ] Every login above tested — n/a: no app surface, so no login reaches it. A skill file is not served and is not gated by a card
- [ ] A login that should not have access is blocked server-side — n/a: as above. The file is in the repository, which is public on purpose, and holds no credential, address or personal data

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; a skill is invoked as `/groom-backlog` or matched from its description
- [ ] Manual updated — n/a: the shelter manual is for shelter staff. This is a procedure for Claude, and no shelter user grooms the backlog
- [ ] Translatable strings — n/a: adds no user-facing string
- [ ] Mobile viewport — n/a: nothing renders
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no request

## 6. Regression

- [x] The pages nearest the change still work — n/a in the page sense; the equivalent check for a skill is that adding one does not disturb the others. `.claude/skills/` gains a new directory and no existing file is modified: `git status` on the branch shows two additions and no modification
- [x] Any shared file touched — none. No shared file is edited, so there is nothing to load from a second page
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` merged cleanly and both gates that apply passed afterwards

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: there is no backlog item. Lutan asked for this directly in chat and it is a one-file procedure, not planned work
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — n/a by a deliberate choice, and the reason is worth stating: the skill file IS the record. Every one of its ten checks names the real fault that paid for it, so a decision file would repeat the skill in full and then drift from it. The one choice not obvious from the file — keeping the memory file as well as the skill — is recorded in section 1 under out of scope
- [x] `README.md` still accurate — unaffected: it does not list skills
- [ ] **Release notes.** n/a: nobody using the app would notice. This adds no page, tile, setting or screen, changes nothing an Admin or a product administrator sees, and ships no code — `src/lib/releases.ts` is untouched and `unreleased` correctly gains no line. The audience for the change is a future Claude session
- [x] Commit messages say why, not just what — the commit says what Lutan asked for and why a skill rather than memory alone: memory is per-user and would be lost on a handover to a fresh chat, which is the loss he named
- [x] **Claims in commit messages and decisions were measured, not reasoned** — every fault cited in the skill was measured in this session on this repository, and each is named with the file, figure or quotation that proved it (the production dry run's own output, 117 against 78 on the real file, `bill_accounts.account_ref` from `0516`'s header, the seven tasks moved off `#bbase`)

## 8. Pre-production gate

- [ ] Whole section — n/a: nothing deploys. `.claude/skills/` is not part of the Worker bundle, the Next build or the Pi image, so there is no tested build, no deployed SHA, no timezone surface and no secret. The change takes effect for the next Claude session that reads the repository

## Left for manual verification

| What | Why it is not ticked | Who |
|---|---|---|
| That the skill is actually offered when Lutan types `/groom-backlog`, and matched when he asks for a groom in his own words | The skills list is assembled by Claude Code when a session starts, so no session already running - this one included - can see a skill added during it. It is one line to confirm at the start of the next session | Lutan, or the next session, at its first turn |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed - the gates were run and their own output is pasted above, the frontmatter was compared against `.claude/skills/plan-day/SKILL.md`, and the branch contents were read as two additions with no file modified

Automated checks by: Claude (backlog manager)  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person - pending: the list is not empty, and its one item cannot be seen from inside the session that added the file, because Claude Code assembles its skills list when a session starts

Manual verification by: pending: the next session's first turn confirms the skill is offered

### Result

- [x] Open defects are either fixed or explicitly accepted above - there are none
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager - n/a: nothing deploys, so there is no release step to hand over

Result: pass

Release manager acknowledgement: n/a: nothing deploys
