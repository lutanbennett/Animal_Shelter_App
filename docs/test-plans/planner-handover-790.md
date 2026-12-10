# Feature test plan

---

## Header

| | |
|---|---|
| Feature | planner-handover-790 — the planner handover written with NOTHING merged since `789`, on Lutan's instruction |
| Backlog item | `docs/backlog.md` → none. A handover is written every nine merged planned-stream PRs (`CLAUDE.md`); it is not a backlog item |
| Branch / worktree | `claude/planner-handover-790` @ `C:\Development\Animal_Shelter_planner-handover-790` |
| Dev server | n/a: a document; nothing to serve |
| PR | opened from `claude/planner-handover-790`; the number is on the PR this checklist is pasted into — not guessed here, because a wrong number in a header is worse than none |
| Tested by / date | Claude Opus 5 (planner session) / 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | 36fa54e07 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — replaces `docs/planner-handover.md` with edition `790`, a delta against `789` covering **no merged stream PRs at all** — Lutan asked for the handover again before batch 3 merged, so the edition's content is the state of the three in-flight streams and what changed in the backlog overnight, and it says in its first line that it carries no measurements
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No `src/`, no `worker/`, no `scripts/`, no migrations
- [ ] Cards affected identified — n/a: a handover is read by one Claude chat. It grants nothing and no login can reach it
- [x] Anything explicitly **out of scope** written down — `docs/release-handover.md` is the release manager's and is untouched; every decision file is untouched; and **no backlog edit was made on this branch, nor anywhere this round** — this branch's diff is one prose file and this plan. The three backlog commits the edition reports (`c904e6ad0`, `32376ddce`, `13c4e705a`) were made this morning by a different chat on the `backlog` branch and reached `main` before this worktree existed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — not needed: the worktree was created from `origin/main` at `13c4e705a`, the tip at the time, and `worktree.mjs list` reported it neither ahead of nor behind `main`. **Nothing was merged in, so there was nothing to break. The daily sync was NOT run this round** — this is not a plan-day turn, and `main` was already current with the `backlog` branch.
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
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR. **AND IT WAS NOT RUN THIS ROUND.** The edition's production figure (511 applied, 1 pending, `0511_bill_date_precision.sql`) is **carried from `788` and `789`, and the edition labels it as unchanged rather than as re-measured**. What WAS measured here is that `0512_views_expose_labels.sql` now exists on `claude/labels-views-schema` and on no other branch (`git ls-tree`), which is the only migration claim this edition makes of its own
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR. `0511` is still pending on production and `0512` is held by an in-flight stream; **neither is this PR's to apply, and `#bdate` task 4 records `0511` as an `event` waiting on the next release**

## 4. Functional checks

- [x] Happy path works end to end — a handover's happy path is that the next planner can act on it without re-deriving anything, **and the hardest case for this edition is a planner who opens it mid-batch**. So batch 3's three streams are given as a table of branch states with the commit counts, each marked `HELD`, with an explicit instruction not to touch the folders; the three leftovers and the one stale worktree are named with the command that clears them; and `claude/funny-thompson-hweq63` is named as the one branch NOT to touch, quoting `list`'s own warning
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

- [x] The pages nearest the change still work — **the regression surface of a handover is whether its claims are true, so that is what was checked, and this edition's claims are about state rather than figures.** Measured: **zero merged stream PRs since `789`**, from `gh pr list --state merged` (last merge on `main` is `789`'s own #2245) and `gh pr list --state all --head claude/<slug>` returning empty for all three batch 3 slugs; each batch 3 branch's commit count and subjects from `git log origin/main..claude/<slug>`; each folder's `HELD`/`reserved`/`STALE` state from `worktree.mjs list`; `0512`'s existence from `git ls-tree`; and the three backlog commits **read in full from their own commit messages**, not from the backlog file. **One figure is quoted, not re-counted: the 58 → 54 open items comes from `32376ddce`'s own message**, and the edition states it as that commit's claim
- [x] Any shared file touched checked from a second, unrelated page — **`docs/planner-handover.md` is read by `scripts/lib/handover-fresh.mjs`** and by nothing else. **Read its answer as "not stale", never as "already pushed"** — the wording trap `788` recorded, still unfixed, which is why it is run after the merge and the pull rather than before.
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged in. The branch is one commit of prose on top of `origin/main` at `13c4e705a`

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover closes no backlog item, **and this round made no backlog edit at all**. The three backlog commits the edition reports were another chat's work on the `backlog` branch, which is where backlog edits belong. **`#lnkbr` is still open although built, and still deliberately NOT ticked**: it was offered to Lutan, he moved on, and it is recorded in the edition with its evidence for whoever next opens the backlog
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: a handover records measurements, not design choices. **Where this edition states a decision of Lutan's, it quotes him and points at the item that holds it**
- [x] `README.md` still accurate — unchanged by this PR and not contradicted by it
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator can see a planner handover; nothing appears, moves or disappears. It is read by one Claude chat
- [x] Commit messages say why, not just what — the commit says why a handover with no table is still worth writing: three things a next planner would otherwise act on wrongly, including an item ordering that replaced four separate items and a claim the planner itself had written down as settled fact
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every state claim was read from `gh`, `git` or `worktree.mjs list` this morning and is dated in the edition. **Two things are explicitly NOT presented as measurements**: the production migration counts, carried from `788` and labelled unchanged, and the 54 open items, attributed to the commit that claims it. **The edition's own "no measurements" section says plainly that two consecutive editions have now deferred the same three readings, and that the per-file rate instrument `789` derived has never been tested**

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
| 1 | medium | **The edition carries no measurements, and it is the second in a row to defer the same three streams.** `789` was written at six merged streams, `790` at zero | accepted — both were Lutan's own call, and he asked for this one knowing batch 3 was open. **Mitigated rather than hidden**: the edition has a section saying what `791` owes (three `stream-usage:` comments, a floor re-derived from them, and the first test of `789`'s per-file rate) |
| 2 | low | The production migration figure (511 applied, 1 pending) is **carried, not re-measured** — `apply-migrations.mjs --status` was not run this round | accepted — nothing has deployed since `789`, and running it costs a production read for a figure no decision rests on today. **Labelled in the edition as unchanged from `788`, never as freshly measured**, which is the honest form |
| 3 | low | 54 open items is quoted from a commit message rather than counted from `docs/backlog.md` | accepted — the commit that made the change verified it (`#z04wr` 2 of 10, `#wsadd` 1 of 6, 1444 ticked, 54 open) and the edition attributes it. **A re-count here would measure the same file the commit measured an hour earlier** |
| 4 | low | `#lnkbr` is open in the backlog although the code is built and cites the item by name | **still deferred, deliberately** — carried from `789`. Offered to Lutan, he moved on, so it is not done unasked; the evidence is in the edition |
| 5 | low | `check-handover-fresh.mjs` still prints `CURRENT: edition N matches origin/main` when the local copy is ahead and unpushed | carried from `788` and `789` — still one string in another stream's script, still not worth a backlog item, still written where planners meet it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed — **including section 2, where the tick says the gates command ran and reported `skipped` four times, not that four gates passed**

Automated checks by: Claude Opus 5 (planner session)  Date: 2026-12-10

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a handover is read and acted on by the next planner chat, which is the verification; there is no screen for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: a handover ships in no release and reaches no deployed surface

Result: pass with accepted defects

Release manager acknowledgement: n/a: not part of a release
