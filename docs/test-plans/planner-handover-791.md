# Feature test plan

---

## Header

| | |
|---|---|
| Feature | planner-handover-791 — the planner handover carrying the eight measurements `790` owed, and his instruction to restart the stream counter at 0 |
| Backlog item | `docs/backlog.md` → none. A handover is written every nine merged planned-stream PRs (`CLAUDE.md`); it is not a backlog item |
| Branch / worktree | `claude/planner-handover-791` in the main checkout `C:\Development\Animal_Shelter_App` — **no worktree was created**, because nothing is in flight and no stream could collide with a prose file |
| Dev server | n/a: a document; nothing to serve |
| PR | opened from `claude/planner-handover-791`; the number is on the PR this checklist is pasted into — not guessed here |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | ffb15f9f5 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — replaces `docs/planner-handover.md` with edition `791`, a delta against `790` carrying the **eight `stream-usage:` readings `790` deferred**, the floor derived from them, the bills round's ruling and findings, and his instruction of 2026-12-11 that the stream counter starts from 0
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No `src/`, no `worker/`, no `scripts/`, no migrations
- [ ] Cards affected identified — n/a: a handover is read by one Claude chat. It grants nothing and no login can reach it
- [x] Anything explicitly **out of scope** written down — `docs/release-handover.md` is the release manager's and is untouched; every decision file is untouched; **no backlog edit is on this branch** (the round's backlog work was committed on the `backlog` branch, where it belongs); and `.plan-day.md` is gitignored, so the counter reset is recorded there outside this PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — not needed: this branch was cut from `main` at `ffb15f9f5`, the tip, in the main checkout. **Nothing was merged in, so there was nothing to break**
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — pasted below as the run printed it. **ALL FOUR READ `skipped`. NOT ONE GATE RAN AND NOTHING WAS VERIFIED BY THEM.** `gates.mjs` decided that itself: only documents changed. **The tick means the command was run and reported honestly, NOT that four gates passed.** The only verification this PR has is section 6; weigh it on that

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. **And a docs-only PR skips the real checks, so a green tick here would be evidence of nothing**

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration. **Measured anyway, because the edition states it:** the highest on `main` is `0516_meter_readings.sql`, so the slot is free at `0517` and no branch holds it (no open PRs)
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR, **and it was NOT run this round.** The edition quotes no production migration figure at all this edition, rather than carrying `790`'s forward unlabelled
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR. `0511`–`0516` are the release manager's to sequence, not this PR's

## 4. Functional checks

- [x] Happy path works end to end — a handover's happy path is that the next planner can act on it without re-deriving anything. **The hardest case for this edition is a planner opening it to plan a new day**, so it opens with the counter instruction, then states plainly that nothing is in flight, the slot is free, two merged worktrees are still listed and which of the two is HELD and must be asked about rather than cleared
- [ ] Data persists — n/a: a document
- [ ] Create / edit / delete all exercised — n/a: a document
- [ ] Empty state renders sensibly — n/a: no rendered surface
- [ ] Invalid input is rejected with a readable message — n/a: no input path
- [ ] Boundary cases checked — n/a: no values or limits in the change

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing — the file is not served | n/a | n/a |
| signed out | nothing — the file is not served | n/a | n/a |

- [ ] Every login above tested — n/a: `docs/planner-handover.md` is not served by any route and no card can reach it
- [ ] A login that should not have access is blocked server-side — n/a: no route serves this file

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; nothing is served
- [ ] Manual updated — n/a: the manual is for shelter users; a planner handover is not a user document
- [ ] Translatable strings go through the translation path — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — **the regression surface of a handover is whether its claims are true, so that is what was checked, and this edition is mostly figures.** Every one of the eight `stream-usage:` lines was read with `gh pr view <n> --json comments` and the table's tokens, messages, model, effort and band are copied from them, not retyped from memory. **The floors are arithmetic on those two columns and nothing else.** `#2272`'s missing comment was confirmed by the same command returning no match. State claims: no open PRs (`gh pr list --state open`, empty), the two remaining worktrees and their `reserved`/`HELD` states (`worktree.mjs list`), the migration tail (`ls supabase/migrations`), and 60 open items (`grep -c '^- \[ \]' docs/backlog.md`, counted here rather than quoted from a commit)
- [x] Any shared file touched checked from a second, unrelated page — **`docs/planner-handover.md` is read by `scripts/lib/handover-fresh.mjs`** and by nothing else. **Read its answer as "not stale", never as "already pushed"** — the wording trap `788` recorded, still unfixed, which is why it is run after the merge and the pull rather than before
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged in. The branch is one commit of prose plus this plan on top of `main` at `ffb15f9f5`

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover closes no backlog item, and this branch makes no backlog edit. **`#lnkbr` is still open although built, and still deliberately NOT ticked**: it was offered to Lutan, he moved on, and it is carried in the edition with its evidence
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: a handover records measurements, not design choices. Where this edition states a decision of Lutan's it quotes him
- [x] `README.md` still accurate — unchanged by this PR and not contradicted by it
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator can see a planner handover; nothing appears, moves or disappears. It is read by one Claude chat
- [x] Commit messages say why, not just what — the commit says why this edition matters: the floor is now a measured constant rather than a thing each plan re-derives, and the counter instruction prevents the batch-number confusion he raised in his own words
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure in the table is read from a PR comment; every floor is arithmetic on it; every state claim is read from `gh`, `git` or `worktree.mjs list` on 2026-12-11. **Two things are explicitly NOT presented as measured**: `#2272`'s spend, recorded as gone rather than estimated, and `789`'s per-file rate instrument, which the edition says has still never been tested

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no logic in this PR; prose has no clock
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: the bands and floors in this edition are reported figures, not code. **No threshold in the repository changes in this PR**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates line in section 2 is the run's own last line
- [ ] Public pages re-checked after a cache purge — n/a: nothing public changes
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: neither a migration nor code
- [ ] `--env production --dry-run` run and clean — n/a: no migration in this PR
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration in this PR
- [ ] Rollback position stated, **including what it does not cover** — n/a: a prose file on `main`. Reverting it is a revert commit; it reaches no deployed surface and no database, so there is nothing a rollback would fail to cover

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **PR #2272's `stream-usage:` comment was never posted and its worktree has since been cleared, so that stream's spend is gone.** Second loss of this kind; `#2234` was the first | accepted — **recorded in the edition as `unmeasured`, never estimated.** Both losses were a missing comment rather than early clearing, so the clearing rule is not the fault; the stream not posting is. Worth noting that seven of eight did post |
| 2 | low | `bills-supplier-map` (#2278) carries `band=unmeasured` — it was not set up by this planner, so there is no band to judge its 189,522 against | accepted — the edition says so, and uses its 107,377 floor as the one informative thing about it: ~4k above the six matched streams, i.e. a brief-size difference |
| 3 | low | **`789`'s per-file rate instrument (~2,400 tokens a file) has still never been tested**, three editions after it was derived | carried — none of these eight was a mechanical call-site sweep, which is the only shape it models. **The edition says plainly not to quote it as measured** |
| 4 | low | No production migration status was read this round | accepted — nothing has deployed and no decision today rests on it. **The edition quotes no production figure at all rather than carrying `790`'s forward**, which is the honest form |
| 5 | low | `#lnkbr` is open in the backlog although the code is built and cites the item by name | **still deferred, deliberately** — carried from `789` and `790`. Offered to Lutan, he moved on, so it is not done unasked; the evidence is in the edition |
| 6 | low | `check-handover-fresh.mjs` still prints `CURRENT: edition N matches origin/main` when the local copy is ahead and unpushed | carried from `788`–`790` — still one string in another stream's script, still written where planners meet it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed — **including section 2, where the tick says the gates command ran and reported `skipped` four times, not that four gates passed**

Automated checks by: Claude Opus 5 (planner session)  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a handover is read and acted on by the next planner chat, which is the verification; there is no screen for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: a handover ships in no release and reaches no deployed surface

Result: pass with accepted defects

Release manager acknowledgement: n/a: not part of a release
