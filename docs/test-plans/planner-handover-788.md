# Feature test plan

---

## Header

| | |
|---|---|
| Feature | planner-handover-788 — the planner handover after ten merged stream PRs |
| Backlog item | `docs/backlog.md` → none. A handover is written every nine merged planned-stream PRs (`CLAUDE.md`); it is not a backlog item |
| Branch / worktree | `claude/planner-handover-788` @ `C:\Development\Animal_Shelter_planner-handover-788` |
| Dev server | n/a: a document; nothing to serve |
| PR | opened from `claude/planner-handover-788`; the number is on the PR this checklist is pasted into — not guessed here, because a wrong number in a header is worse than none |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 60a72339a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — replaces `docs/planner-handover.md` with edition `788`, a delta against `787` covering the ten merged stream PRs #2222, #2224–#2226, #2228–#2230 and #2233–#2235
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No `src/`, no `worker/`, no `scripts/`, no migrations
- [ ] Cards affected identified — n/a: a handover is read by one Claude chat. It grants nothing and no login can reach it
- [x] Anything explicitly **out of scope** written down — `docs/release-handover.md` is the release manager's and is untouched; every decision file is untouched; and `docs/backlog.md` appears in this branch's diff **only because `worktree.mjs sync` merged `origin/main` in**, which had already absorbed today's `backlog` branch commit `a9dbe775c`. **No backlog edit was made on this branch**, which is the rule

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run, and it **did** merge `origin/main` in (`60a72339a`): the gates reported the branch one commit behind on the first run, so it was synced and the gates re-run on the merge commit. **The block below is the second run, on the synced tip.**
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
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR. **It WAS run for the edition's own figures, bare and against production: 511 applied, 1 pending (`0511_bill_date_precision.sql`). This supersedes `787`'s 504/3** — release `0.55.1` applied the rest, so the five files Lutan said *"Not yet"* to this morning are no longer pending
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR. `0511` is pending on production and is named in the edition; **it is today's own migration and is not this PR's to apply**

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

- [x] The pages nearest the change still work — **the regression surface of a handover is whether its claims are true, so that is what was checked.** Re-measured for this edition rather than carried from `787`: production migrations (**511 applied, 1 pending**, bare); dev (**511 applied, 0 pending**); nine of the ten `stream-usage:` comments read from their own merged PRs, and **#2234's figures read live with `get_usage`/`get_session` because it posted none** — taken before its worktree was cleared, which is what that step exists for; the ten-PR set listed with `gh pr list --state merged` filtered to after `787`'s own PR #2223, with #2222 added because it merged 50 seconds before it; the floor re-derived from all ten `tokens − messages` pairs (**100,354–105,708**); and **`check-menu-coverage.mjs` read directly**, which is what found `#mcvst`
- [x] Any shared file touched checked from a second, unrelated page — **`docs/planner-handover.md` is now read by `scripts/lib/handover-fresh.mjs`, which is new today (#2228)**, so the "one reader, no importer" claim in `787` is out of date. **It was run against this edition and prints `CURRENT`**; the wording trap that answer carries is written into the edition itself. Nothing else loads the file.
- [x] Nothing merged from `main` during `sync` was broken by this branch — `origin/main` was merged in and brought only `docs/backlog.md` and `docs/backlog-names.json`, which this branch does not touch. No conflict, and the gates were re-run afterwards

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover closes no backlog item. **Today's backlog edits went to the `backlog` branch in `a9dbe775c`, which is where they belong**: `#mcvst`, `#tgsmd` and `#bfmis` filed; `#bcats` corrected and retagged `buildable` → `stream`; `#bdate` and `#y1dqu` amended. **This edition was written AFTER that commit on purpose**, so it carries no OWED list
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: a handover records measurements, not design choices. **Where this edition states a decision of Lutan's, it quotes him and points at the item that holds it**
- [x] `README.md` still accurate — unchanged by this PR and not contradicted by it
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator can see a planner handover; nothing appears, moves or disappears. It is read by one Claude chat
- [x] Commit messages say why, not just what — the commit says why the findings matter more than the figures this time, and names the two that are the planner's own fault
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure came from a `stream-usage:` comment on its own merged PR, except #2234's, which was read live and is labelled as such. The two migration counts were re-run bare. **The correction to `787` is a measurement** (`apply-migrations.mjs --status --env production`), and so is `#mcvst`: `CLAUDE.md`'s claim about `check-menu-coverage.mjs` was tested by reading the script, which is the step whose absence caused the fault. **The edition records two of its four findings as the planner's own error**, including one it put into another PR's body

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
| 1 | low | The edition is ~30 lines over the ~150 target | accepted — down from `787`'s ~50, because the OWED list is gone. Stated in the edition's own opening |
| 2 | low | `check-handover-fresh.mjs` prints `CURRENT: edition N matches origin/main` when the local copy is **ahead and unpushed**, not matching | **deferred — not filed as a backlog item, on purpose**: it is one string in a script another stream shipped today, and filing an item for a word is over-filing. **Written into the edition where planners meet it**, so the misread cannot happen silently. Fix it in one line next time that file is open |
| 3 | low | `#slocn`'s three priced matching shapes could not be written onto the item, because the tag guard refuses a second same-day edit and there was nothing honest to change in its tag | accepted — the cause is filed as `#tgsmd`, and the shapes are carried in both this edition and `.plan-day.md` so they survive the brief's deletion |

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
