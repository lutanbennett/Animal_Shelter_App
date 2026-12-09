# Feature test plan

---

## Header

| | |
|---|---|
| Feature | planner-handover-786 — the planner handover after ten merged stream PRs |
| Backlog item | `docs/backlog.md` → none. A handover is written every nine merged planned-stream PRs (`CLAUDE.md`); it is not a backlog item |
| Branch / worktree | `claude/planner-handover-786` @ `C:\Development\Animal_Shelter_planner-handover-786` |
| Dev server | n/a: a document; nothing to serve |
| PR | opened from `claude/planner-handover-786`; the number is on the PR this checklist is pasted into — not guessed here, because a wrong number in a header is worse than none |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | bc113af85 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — replaces `docs/planner-handover.md` with edition `786`, a delta against `785` covering ten merged stream PRs
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No `src/`, no `worker/`, no migrations, no scripts
- [ ] Cards affected identified — n/a: a handover is read by one Claude chat. It grants nothing and no login can reach it
- [x] Anything explicitly **out of scope** written down — `docs/release-handover.md` is the release manager's and is untouched; so are the backlog and every decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — pasted below exactly as the run printed it. **ALL FOUR READ `skipped`. NOT ONE GATE RAN, AND NOTHING WAS VERIFIED BY THEM.** `gates.mjs` decided that itself: only documents changed, and it notes that CI’s own `check` job skips a docs-only diff too. **The tick means the command was run and reported honestly, NOT that four gates passed** — there is no code in this PR for them to judge. `--all` would have forced four real runs on a prose change and was deliberately not used. **So the only verification this PR has is the re-measurement recorded in section 6**, and a reader should weigh it on that, not on a gates line

```
=== gates: typecheck SKIPPED — only documents changed (CI’s check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI’s check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI’s check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI’s check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. **And a docs-only PR skips every real check, so a green tick here is evidence of nothing**

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR. **It was run for the edition's own figures: production reads 504 applied, 2 pending**
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — a handover's happy path is that the next planner can act on it. Every **FOR YOUR FIRST TURN** bullet carries the command or the proof that settles it, and every figure carries its source and date
- [ ] Data persists — n/a: a document
- [ ] Create / edit / delete all exercised — n/a: a document
- [ ] Empty state renders sensibly — n/a: no rendered surface
- [ ] Invalid input is rejected with a readable message — n/a: no input path
- [ ] Boundary cases checked — n/a: no values or limits in the change

### Role access matrix

n/a for this change: `docs/` is not served and grants nothing.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a: a document, not served to any login |

- [ ] Every login above tested — n/a: not reachable by any login
- [ ] A login that should not have access is blocked server-side — n/a: not served at all

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry
- [ ] Manual updated — n/a: the manual is for shelter users; this is read by a Claude chat
- [ ] Translatable strings go through the translation path — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no browser involved
- [ ] Network clean — n/a: no requests

## 6. Regression

- [x] The pages nearest the change still work — n/a as pages. **The inherited claims were re-measured rather than carried**: production migration status, the two `#acctm` commands, the absence of any Cloudflare credential, and all ten `stream-usage:` figures read from their merged PRs
- [x] Any shared file touched checked from a second, unrelated page — nothing imports `docs/planner-handover.md`. `check-release-handover.mjs` reads the **release** handover, which this PR does not touch, and was run: it reports that handover current at `0.54.2`
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` brought in the batch-3 merges; this branch touches neither their files nor their items

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover ticks nothing. **The three findings it hands over are named under OWED for the next planner to file**, deliberately not filed here
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the one decision of this round, `"run the day"`, has its own file in PR #2210. A handover records; it does not decide
- [x] `README.md` still accurate — unchanged; it does not describe the handover
- [ ] **Release notes.** n/a: nobody using the app would notice. A handover is read by one Claude chat; no page, tile, setting or screen changes, and no Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what — and the first attempt's message was wrong (it captured a nested heredoc and committed the test plan text). **Amended and force-pushed with lease, with the amendment stated in the message itself**
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the point of the edition. Four claims inherited from `785` were re-measured and **one was wrong**: the six pending production migrations are two. That correction is the handover's first bullet

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: a handover never ships to a host
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deployed
- [ ] Deployed to test — n/a: not part of any build output
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployed
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic; the dates in the text are recorded measurements
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: the band table's scale rows are **not** changed by this PR, deliberately. The edition argues they should stay where they are and says why
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the gates block above is the only tool output in this plan, and it is pasted verbatim
- [ ] Public pages re-checked after a cache purge — n/a: no public page affected
- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added. **The handover reports two Worker secrets as MISSING and as his hands; reporting is not adding**
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [x] Rollback position stated, **including what it does not cover** — `git revert` restores edition `785`. **What it does not cover:** a chat that has already read `786` keeps acting on it, and the counter reset it declares is not undone by a revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | Low | The edition is ~203 lines against the ~150 target | Accepted, and said in its own opening line with the reason. Trimmed of everything `785` repeats; nothing cut that a planner would need |
| 2 | Low | The first commit captured a nested heredoc and used the test plan text as its message | Fixed by amend and force-push with lease, before any PR existed and with the amendment recorded in the new message |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | n/a: a handover has no surface a person must look at — the next planner chat reading it is its own verification | n/a |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5 (planner session)  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing in a handover needs a person to look at it

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a as a release step: nothing in this PR is deployed

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing in this PR is deployed
