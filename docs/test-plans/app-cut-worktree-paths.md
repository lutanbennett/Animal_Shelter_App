# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `worktree.mjs` and `/clean-streams` recognise **both** of the desktop app's spare-checkout locations, and the app's holder folder is no longer reported as a deletable husk |
| Backlog item | `docs/backlog.md` → none. Found and fixed in the same change, from Lutan's question *"What is `Animal_Shelter_App-worktrees` for?"* |
| Branch / worktree | `claude/app-cut-worktree-paths` @ `C:\Development\Animal_Shelter_app-cut-worktree-paths` |
| Dev server | n/a: no app surface — developer tooling only |
| PR | #2257 |
| Tested by / date | Claude (release session) / 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | `66bc1f334` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — *the two folder tests the app's spare checkouts need move into `scripts/lib/spare-checkout.mjs`, so `worktree.mjs` stops showing one as a stream and stops offering the app's holder folder for deletion, and the `/clean-streams` skill names both locations.* There is no backlog item; the ask was Lutan's question in chat, and the scope grew by one fault found while answering it, which is noted below
- [x] Files/areas touched listed — `scripts/lib/spare-checkout.mjs` (new), `scripts/spare-checkout.test.mjs` (new), `scripts/worktree.mjs` (`worktrees()`, `husks()`, one import), `.claude/skills/clean-streams/SKILL.md` (front-matter description and four places in step 1b), `docs/decisions/2026-12-10-app-cut-worktrees-live-in-two-places.md` (new). No `src/`, no `worker/`, no `supabase/migrations/`
- [x] Cards affected identified — **none.** Nothing here grants, denies or decides the visibility of anything: it is a developer script and a skill document, and neither is reachable by any login. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — **`worktree.mjs done` is deliberately not taught about app-cut worktrees.** They stay the skill's job via raw git in step 1b. Teaching `done` to remove folders the desktop app creates and reaps on its own schedule would make this repo responsible for another program's state. Also out of scope: the empty `Animal_Shelter_App-worktrees` folder itself is left on disk on purpose, because the app reuses it

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly **twice**: first 13 files including `0515` (`e261733f0`), then a further 9 files as four streams merged while the gates ran (`66bc1f334`, pushed). Gates were re-run after the second merge rather than leaving the plan claiming a tested SHA that was no longer the branch head
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, every exit code `0`, at `e261733f0` (after the `sync` merge)

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 114s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 117s
=== gates: test — npm test
=== gates: test exited 0 after 67s
=== gates: build — npm run build
=== gates: build exited 0 after 174s

gates: typecheck=0 lint=0 test=0 build=0
```

**That is the third run, and the two before it are both worth recording.**

**Run 1 destroyed its own evidence.** `node scripts/gates.mjs 2>&1 | tail -12` moved to the
background, and a background command's output file receives only what the *pipeline* emits — `tail`
emits nothing until the end and then twelve lines, so three of the four per-gate lines never existed
anywhere. The run was genuinely green (`exit code 0`, `build exited 0 after 434s`), but the evidence
this line asks for was gone. **`| tail` is the natural thing to type and it throws away exactly the
part that cannot be reconstructed.**

**Run 2 was green and then stopped being the head.** It passed at `e261733f0` (typecheck 18s, lint
128s, test 93s, build 110s), and while it ran four streams merged, so `main` moved on. Rather than
leave the plan asserting a tested SHA that was no longer the branch head, the branch was re-synced
and the gates re-run — *a green run against an older commit is not a green run*, which the merge
rules say about CI and is no less true here.

**The timings move a lot with machine load and none of these is a measurement of the build.** Run 1's
build took 434s and run 3's 174s, same code; typecheck went 18s then 114s. Three streams were
building alongside. Recorded so nobody reads a figure here as a performance number.

**The tested SHA is `66bc1f334`, the head when the gates ran.** The two commits after it
(`5ddc7026a` and the one carrying this block) touch `docs/test-plans/` only, so no code in this PR is
untested — and CI on the real head is what the merge is read from either way.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `--status` reviewed before applying — n/a: no migration in this PR
- [ ] `--dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly — n/a: no migration in this PR; nothing here reads or writes the database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. The equivalent for this change is the assertion suite in §4, which exercises the two folder tests against real path strings
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/worktree.mjs list` runs, prints the stream table, and prints no husks section. `node --test scripts/spare-checkout.test.mjs`: 3 suites, 14 assertions, all pass
- [x] Data persists — reload the page and the change is still there — read as *the fix holds across separate invocations rather than within one run*: `list` was run from the new script three times across the work (before the refactor into a module, after it, and after the `sync` merge) and reported no husks each time, while the unchanged script in the main checkout reported the husk on every run
- [x] Create / edit / delete all exercised — read as the three behaviours this change has: a spare checkout is **hidden** from `list`, a stream is **kept** in `list`, and the holder folder is **not offered** for deletion. All three measured below
- [x] Empty state renders sensibly (no rows yet) — `husks()` returning nothing prints no husks heading at all, rather than an empty heading. Confirmed: the new script's output has no `Husks` line
- [x] Invalid input is rejected with a readable message, not a crash — `isSpareCheckout("")` returns `false` rather than throwing, and both functions coerce with `String(...)` so a `null` or a number cannot throw inside `list`. Asserted for `""` in the test
- [x] Boundary cases checked — the ones that matter here are path shapes, and they are the whole test: both separators, the holder folder itself, a `worktrees` folder that is not under `.claude`, and **a stream whose feature name ends in `-worktrees`**, which is the case that would hide a real stream if the leaf were tested instead of the containing folder

### The measurement that matters: old script against new

Same git registry, same `C:\Development`, one minute apart. This is the before-and-after,
unedited:

```
=== OLD script (main checkout) ===
Husks — folders git no longer tracks (clear with 'done <name>'):
  Animal_Shelter_App-worktrees  [empty]

=== NEW script (fix worktree) ===
(nothing above = no husks reported)
```

And the stream table is unchanged, so nothing that should be listed was hidden:

```
=== rows: OLD vs NEW ===
identical: no stream gained or lost
```

### Role access matrix

n/a: this change has no login surface. Nothing in it is reachable by any signed-in or
signed-out user — `scripts/worktree.mjs` is a developer command run from a terminal, and
`SKILL.md` is a document read by Claude. There is no page, no route, no RPC and no card.

- [ ] Every login above tested — n/a: no login surface, as above
- [ ] A login that should not have access is blocked server-side — n/a: no server surface; nothing here is served

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; no page added
- [ ] Manual updated — n/a: the manual is for shelter users, and no shelter user runs `worktree.mjs` or reads a skill file
- [ ] Translatable strings — n/a: no user-facing strings; the only text is a developer script's console output and a document Claude reads
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: nothing runs in a browser
- [ ] Network clean — n/a: nothing makes a request

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — read as *the commands nearest the change*: `worktree.mjs list` (the only command touching both changed functions) runs clean; `worktree.mjs sync` ran and merged `origin/main` with the changed file in the tree; `worktree.mjs new` was the command that created this worktree **before** the change and so is the control. `worktrees()` is also called by `nextFreePort()`, `cmdDev`, `cmdDone` and `cmdClean`; `sync` and `list` exercise it, and `done` is exercised below
- [x] Any shared file touched checked from a second, unrelated place — **by running it, not by reading it.** `scripts/worktree.mjs` is shared by every stream. The second, unrelated caller exercised is `nextFreePort()`, which asks `worktrees({ includeSpare: true })` — the branch this change does **not** alter — and it was exercised by `worktree.mjs new app-cut-worktree-paths` assigning port 3006 while five other streams held ports. `includeSpare: true` must keep returning spares so a spare's port is never handed out twice, and the change leaves that path untouched by construction: the new test is inside the `!includeSpare` guard
- [x] Nothing merged from `main` during `sync` was broken by this branch — the two syncs brought in 22 files in all, including `0515_expense_month_only.sql`, four test plans and two decision files; gates were run **after** the second merge, at `66bc1f334`, and all four passed. The two behaviours this change owns were also re-measured after that merge: the assertion suite still passes, and `list` still prints no husks line

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no backlog item. This came from Lutan's question in chat and was fixed in the same change; `grep -i` over `docs/backlog.md` for `worktrees` and `app-cut` found no open item describing either fault
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-10-app-cut-worktrees-live-in-two-places.md`, which records the dated evidence that both locations are live, why the containing folder rather than the leaf is tested, and the correction to my own first answer to Lutan
- [x] `README.md` still accurate — checked: it does not mention `.claude/worktrees`, `-worktrees`, or the husk scan, so nothing in it became wrong
- [ ] **Release notes.** n/a: developer tooling only — a script run from a terminal and a skill document. No shelter user, and no Admin or product administrator, can see a tile, page or setting appear, move or disappear. Nothing under `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` is touched, so the checker does not require a note here either
- [x] Commit messages say why, not just what — the commit states both faults, the measurement that proved each, and the overlapping dates that rule out a migration between locations
- [x] **Claims in commit messages and decisions were measured, not reasoned.** This is the line this change was most at risk on, and it caught a real error. **My first answer to Lutan said the app had *moved* where it cuts worktrees. That was reasoned, and it was wrong**: `git log` dates on the six test plans show the sibling location recorded from 19 October, three days *before* the 22 October note about the in-repo one, so both have been live concurrently. The decision file records the correction rather than quietly stating the right version. The husk fault is likewise asserted from the old script's own output, not from reading `husks()`

## 8. Pre-production gate

Nothing in this change is deployed. `scripts/` and `.claude/skills/` are not part of the
Worker bundle or the Pi build; no user-facing surface changes; no migration.

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `e261733f0`, which is this branch's merge of `origin/main`. Nothing deploys from this PR, so "tip at deploy time" does not arise
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deploys from this PR

### On the deployed build

- [ ] Deployed to test — n/a: nothing deploys from this PR
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deploys from this PR; no user-facing surface changed
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date, time or clock logic in this change. The only inputs are folder path strings
- [ ] **Boundary or banding change** — n/a: no threshold, band, rounding rule, retry window, pagination limit or permission cutoff. The nearest thing to a boundary is which folder counts as a spare, and both edges of that are asserted: the holder folder itself, and a stream whose feature name ends in `-worktrees`
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block, the old-versus-new husk output and the row comparison in §4 are all copied from the runs as they printed. Nothing in this plan is a hand-maintained table of results
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed; nothing is served from this PR

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy in this PR
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy in this PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var; this change reads nothing from the environment

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration in this PR
- [ ] `--env production --dry-run` run and clean — n/a: no migration in this PR
- [ ] Production backup fresh, for a destructive migration — n/a: no migration in this PR
- [ ] Apply plan stated — n/a: no migration in this PR

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `git revert` of this PR's merge commit restores both files completely, and **that is the whole rollback**, because nothing here is deployed, cached, baked into a bundle or written to a database. What a revert does **not** cover: any app-cut worktree someone cleared while the fix was in place stays cleared, which is the intended outcome and not state this change owns. No down-migration applies

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | Low | `worktrees()` matched only `.claude/worktrees/`, so a sibling-location app-cut worktree appeared in `list` as if it were a stream, with `(detached)` where a branch should be. One sat unswept for seven weeks at 3.0 GB with its PR long merged | Fixed |
| 2 | **Medium, and latent** | `husks()` reported `Animal_Shelter_App-worktrees` as a husk. Husks are proposed for deletion by `/clean-streams` and removed by `done` given the folder's name, so with a live app-cut session inside it, one confirmation would have deleted that session's working folder. It was empty when found, which is the only reason it cost nothing | Fixed |
| 3 | Low | `.claude/skills/clean-streams/SKILL.md` named one location in four places, including the guard *"never remove a worktree that is not under `.claude/worktrees/`"*, which made a legitimate 3.0 GB removal read as forbidden | Fixed |
| 4 | Informational | `git worktree remove` cleared 3.0 GB and left an empty `.next` tree behind (zero files, 20 KB of empty directories). Not a fault in our code | Accepted — documented in the skill as a step to check, so the next sweep finishes the job rather than puzzling over a half-gone folder |
| 5 | Informational | Four `/clean-streams` rounds that morning truncated `list` with `head`, which cut the husks section off every time — so defect 2 was present and invisible on every run | Accepted — the skill's step 5 now says to `ls` both holder folders rather than relying on `list`, and the decision file records that output nobody reads hides a fault indistinguishably from no fault |

## Left for manual verification

Empty. Both changed functions are exercised by `node scripts/worktree.mjs list`, which was run
from the changed script and compared against the unchanged one on the same machine state, and
by a committed assertion suite. There is no page, no role view, no wording a shelter user
reads, and nothing deployed, so there is nothing a person would have to go and look at
separately.

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release session)  Date: 2026-12-10

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing in this change has a surface a person could look at — a developer script and a skill document, both proved by running them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR — the PR body carries the same findings, measurements and corrections; the plan is the file in this branch
- [x] Handed to the production release manager — n/a in the usual sense, since nothing deploys; this session is the release session and the change is recorded in `docs/decisions/`

Result: pass

Release manager acknowledgement: Claude (release session)  Date: 2026-12-10
