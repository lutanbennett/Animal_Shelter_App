

---

## Header

| | |
|---|---|
| Feature | Correct the `0.52.1` record and handover: two things they call open were closed the same day |
| Backlog item | `docs/backlog.md` → n/a: this closes no item; it stops two merged documents stating things that are no longer true (`#bkloc` and `#cfdpi` carry the work itself) |
| Branch / worktree | `claude/record-0-52-1-addendum` @ `C:\Development\Animal_Shelter_record-addendum` |
| Dev server | n/a: documents only — nothing is served, imported or rendered |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `26dd0e06a` — `origin/main` when the branch was cut |

## 1. Scope and risk

- [x] Change is described in one sentence — mark the two superseded bullets in the record in place, add a dated addendum with what was actually run and read back, and correct the handover's outstanding item 2 and section 3
- [x] Files/areas touched listed — `docs/releases/2026-12-02-0-52-1.md`, `docs/release-handover.md`, and this plan. Nothing under `src/`, `worker/`, `supabase/` or `scripts/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by a markdown file
- [x] Anything explicitly **out of scope** written down — **no code was changed to match the documents.** The runbook's own wrong instruction (it names `.env.local` on the Pi, which does not exist there) is **named, not fixed**: it belongs to `#rbdoc`, which already asks for that file's two corrections, and a release's paperwork is not the place to edit the runbook

## 2. Automated gates

- [x] Branch cut from `origin/main` at `26dd0e06a`; no `sync` needed
- [ ] `node scripts/gates.mjs` — n/a: a documents-only change cannot affect typecheck, lint, test or build, and `check-docs-only.mjs` is what CI reads to skip the heavy jobs. **Also deliberate on a loaded machine:** three other worktrees were building when this was written, and a fourth build would have slowed them for no information
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

n/a: no migration.

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-release-handover.mjs` still reports *the handover names 0.52.1*, which is the one mechanical check these two files have
- [x] Data persists — every figure in the addendum is pasted from the run that produced it, not retyped from memory
- [ ] Create / edit / delete, empty state, invalid input, boundary cases — n/a: markdown files with no behaviour and no input

### Role access matrix

n/a: nothing is served or gated; `/releases` is unaffected, since the release entry it renders is unchanged by this PR.

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: a release record is not a manual topic
- [ ] Translatable strings — n/a: internal documents, never shown to a shelter user
- [ ] Mobile viewport — n/a: not rendered anywhere
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect, no page reads either file; what was checked instead is `check-release-handover.mjs`, which must still resolve `0.52.1` as the newest record
- [x] Any shared file touched checked from a second, unrelated page — `docs/releases/` is read by `scripts/lib/release-records.mjs`. **This PR adds no record file and renames none**, so the newest-record resolution and therefore the next release's range start are untouched
- [x] Nothing merged from `main` was broken by this branch — documents only; `main` moved twice while the release ran (a backlog merge and the planner's handover #2024) and neither touches these files
- [x] **The handover is still inside the paperwork budget** — 149 lines against the stated limit of 150, which is why section 3 was rewritten shorter rather than added to

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item is closed by correcting a document. `#bkloc` was ticked and `#cfdpi` retagged on the `backlog` branch, where backlog edits belong
- [ ] Decision file — n/a: nothing novel was decided. The two judgements (taking `--allow-dev-fallthrough` after checking it, and writing to the Pi's overlay rather than the absent `.env.local`) are recorded in the addendum and on `#cfdpi`
- [ ] `README.md` still accurate — n/a: unchanged
- [ ] **Release notes.** — n/a: nobody using the app would notice a release record or a handover; they are internal documents. No shipped behaviour changed — the Worker deploy rebuilt code identical to `0.52.1`'s and the release entry is untouched
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the addendum's figures are read back from the thing itself: the secret list (15 → 23), the deployment id and tag from `wrangler deployments list`, the per-key digest comparison that proved the Pi's runtime file gained exactly two keys, and `status.json`'s own contents

## 8. Pre-production gate

**Nothing here is a gate: this PR describes work already finished on production.**

- [x] Tested SHA recorded in the header
- [x] Deployed SHA matches the tested SHA — n/a as a gate, and recorded for real in the addendum: the Worker deployed from `7ed4f096b`, whose diff against the Pi's `94140ad93` is **empty over every path a deploy bakes**
- [x] Smoke-tested on the deployed build — all six hosts read `0.52.1` on both endpoints after the Worker deploy, served by `pi`
- [ ] Timezone-sensitive behaviour — n/a: no logic here
- [ ] Boundary or banding change — n/a: none
- [x] **Evidence pasted into this plan and the addendum is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: this PR serves nothing, and the release's own purge is recorded above in the record
- [x] Deploy safety lines read — `removed 23 env var(s)` and `Server Actions key cbd55beae8d8`, both unchanged, and no `DNS-RETRY` or error anywhere in the log
- [x] Any new secret/env var exists in the production Cloudflare environment — **this is the subject of the addendum:** both names are now on the Worker (15 → 23 secrets) and on the Pi
- [x] Migration ordering — n/a: no migration in this PR; the release's own ordering is recorded above
- [x] Rollback position — nothing to roll back: no code, no schema, no release entry. The record's own rollback section is unchanged

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none — the reason this PR exists | The merged record and handover both stated that the Pi lacked the two Cloudflare values and that `status.json` did not exist. **Both became false the same day** | **Fixed here.** Marked superseded in place rather than deleted, with a dated addendum, so a later reader meets the original claim and its correction together |
| 2 | low — found while doing the work, not fixed | **`docs/release-procedure.md` tells you to append to the Pi's `.env.local`, and the production Pi clone has no `.env.local`** | **Named, not fixed.** It is a second wrong instruction in the same file as `#rbdoc`'s, and belongs with it; editing the runbook is not a release's job |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing in this PR needs a person. **The two presses the work left are listed in the addendum and on `#bkloc` and `#cfdpi`** and are deliberately not copied here, since a second home is what nothing ever closes | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

Manual verification by: n/a: documents only — nothing is served, imported or rendered, so there is no screen this PR could change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-02
