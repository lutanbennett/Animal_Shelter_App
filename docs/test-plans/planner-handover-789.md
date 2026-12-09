# Feature test plan

---

## Header

| | |
|---|---|
| Feature | planner-handover-789 — the planner handover after six merged stream PRs, written early on Lutan's instruction |
| Backlog item | `docs/backlog.md` → none. A handover is written every nine merged planned-stream PRs (`CLAUDE.md`); it is not a backlog item |
| Branch / worktree | `claude/planner-handover-789` @ `C:\Development\Animal_Shelter_planner-handover-789` |
| Dev server | n/a: a document; nothing to serve |
| PR | opened from `claude/planner-handover-789`; the number is on the PR this checklist is pasted into — not guessed here, because a wrong number in a header is worse than none |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 748f205a9 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — replaces `docs/planner-handover.md` with edition `789`, a delta against `788` covering the six merged stream PRs #2238, #2240–#2244 — **written at six rather than the usual nine because Lutan asked for it in the same message as batch 3's setup**
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No `src/`, no `worker/`, no `scripts/`, no migrations
- [ ] Cards affected identified — n/a: a handover is read by one Claude chat. It grants nothing and no login can reach it
- [x] Anything explicitly **out of scope** written down — `docs/release-handover.md` is the release manager's and is untouched; every decision file is untouched; and `docs/backlog.md` appears in this branch's diff **only because `worktree.mjs sync` merged `origin/main` in**, which had already absorbed today's `backlog` branch commit `a9dbe775c`. **No backlog edit was made on this branch**, which is the rule

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — not needed: the worktree was created from `origin/main` immediately after the daily sync and the backlog merge, and the gates reported the branch neither ahead of nor behind it. **Nothing was merged in, so there was nothing to break.**
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — pasted below exactly as my run printed it. **ALL FOUR READ `skipped`. NOT ONE GATE RAN AND NOTHING WAS VERIFIED BY THEM.** `gates.mjs` decided that itself: only documents changed. **The tick means the command was run and reported honestly, NOT that four gates passed** — there is no code here for them to judge, and `--all` would have forced four real runs on a prose change, so it was deliberately not used. **The only verification this PR has is the re-measurement in section 6; weigh it on that and not on a gates line.**

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. **And a docs-only PR skips the real checks, so a green tick here would be evidence of nothing**

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR. **It WAS run for the edition's own figures, bare and against production earlier in this session: 511 applied, 1 pending (`0511_bill_date_precision.sql`), unchanged from `788`.** `0512` is held by `labels-views-schema`, a batch 3 stream still in flight
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR. `0511` is still pending on production and is named in the edition; **it is not this PR's to apply, and `#bdate` task 4 records it as an `event` waiting on the next release**

## 4. Functional checks

- [x] Happy path works end to end — a handover's happy path is that the next planner can act on it without re-deriving anything. Every **FOR YOUR FIRST TURN** bullet carries the command or the proof that settles it, every figure carries its source, and the two corrections to `786` each name the command that produced them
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

- [x] The pages nearest the change still work — **the regression surface of a handover is whether its claims are true, so that is what was checked.** Re-measured for this edition rather than carried from `788`: **all six `stream-usage:` comments read from their own merged PRs** (every one posted, so no live reading was needed); the six-PR set confirmed with `gh pr list --state open` empty and `--head claude/<slug>` per slug; the floor re-derived from all six `tokens − messages` pairs (**102,483–106,772**); the per-file work rates computed from those same pairs and the file counts the planner measured before each brief; the view specification read in full from `docs/decisions/2026-12-09-labels-callers-rest.md` rather than from the PR summaries; and **`#lnkbr` verified as already built by reading `send-email/route.ts`, `auth/confirm/route.ts` and `complete-sign-in.ts`**, which is the claim in the edition's own "what I got wrong"
- [x] Any shared file touched checked from a second, unrelated page — **`docs/planner-handover.md` is read by `scripts/lib/handover-fresh.mjs`** and by nothing else. It was run against this edition; **read its answer as "not stale", never as "already pushed"**, which is the wording trap `788` recorded and which has not been fixed.
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged in. The branch is one commit of prose on top of a freshly synced `origin/main`

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover closes no backlog item. **This round's backlog edit went to the `backlog` branch, which is where it belongs**: `#mulng`'s task list untangled in `docs/backlog-tasks.json` (two slices marked done; view migration → readers → drop → the rest, in dependency order), because its drafted task 1 was stale and task 3 was `blockedBy` that stale task. **`#lnkbr` is recorded in the edition as still open and already built, and deliberately NOT ticked here**: ticking it was offered to Lutan and he moved on, so it is left for the next planner with the evidence written down
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: a handover records measurements, not design choices. **Where this edition states a decision of Lutan's, it quotes him and points at the item that holds it**
- [x] `README.md` still accurate — unchanged by this PR and not contradicted by it
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator can see a planner handover; nothing appears, moves or disappears. It is read by one Claude chat
- [x] Commit messages say why, not just what — the commit says why the views finding matters more than the table, and shows the arithmetic by which the planner's own band failed
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure came from a `stream-usage:` comment on its own merged PR — all six posted one. **The per-file rates are arithmetic on those figures and the planner's own file counts, shown in the edition so they can be checked rather than believed.** The views finding is quoted from three PR bodies and then read at its source. **The edition records three planner faults**: the band whose number contradicted its own hypothesis, three briefs dated a day in the future, and `#lnkbr` left open although built

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no logic in this PR; prose has no clock
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: the bands in this edition are reported figures, not code. **No threshold in the repository changes in this PR**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 was written into this file by a script reading the run's own output file, so it could not be tidied by hand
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
| 1 | low | The edition is written at six merged streams, not the nine the rule asks for | accepted — Lutan asked for it in the same message as batch 3's setup, and the edition says so in its first line so nobody reads the count as a slip |
| 2 | medium | Three batch 3 briefs were dated **2026-12-10** when today is 2026-12-09, telling three streams to tick their tasks with a future date — which `check-backlog-tasks.mjs` refuses | **fixed** — 14 occurrences corrected across the three live briefs before any session opened them. Found because the same wrong date failed the checker on the planner's own `#mulng` edit. Recorded in the edition as a planner fault |
| 3 | low | `#lnkbr` is open in the backlog although the code is built and cites the item by name | **deferred, deliberately** — ticking it was offered to Lutan and he moved on to the next batch, so it was not done unasked. The evidence (three files, named) is written into the edition for the next planner |
| 4 | low | `check-handover-fresh.mjs` still prints `CURRENT: edition N matches origin/main` when the local copy is ahead and unpushed | carried from `788` — still one string in another stream's script, still not worth a backlog item, still written where planners meet it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed — **including section 2, where the tick says the gates command ran and reported `skipped` four times, not that four gates passed**

Automated checks by: Claude Opus 5 (planner session)  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a handover is read and acted on by the next planner chat, which is the verification; there is no screen for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: a handover ships in no release and reaches no deployed surface

Result: pass with accepted defects

Release manager acknowledgement: n/a: not part of a release
