

---

## Header

| | |
|---|---|
| Feature | Bring `docs/release-handover.md` up to the current status: both of the release's follow-up jobs are finished and confirmed working |
| Backlog item | `docs/backlog.md` → n/a: this closes no item. `#bkloc` and `#cfdpi` were ticked on the `backlog` branch, where backlog edits belong |
| Branch / worktree | `claude/handover-0-52-1-status` @ `C:\Development\Animal_Shelter_handover-status` |
| Dev server | n/a: one markdown file — nothing is served, imported or rendered |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `0e0a1b8fe` — `origin/main` when the branch was cut |

## 1. Scope and risk

- [x] Change is described in one sentence — asked for by Lutan after he confirmed both jobs: *"Update the handover with the current status"*
- [x] Files/areas touched listed — `docs/release-handover.md` and this plan. Nothing else
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by a markdown file
- [x] Anything explicitly **out of scope** written down — **the release record was left alone.** Its addendum still ends by saying nobody has looked at the tile or pressed Attach now, which is no longer true; it was raised with Lutan and he asked for the handover instead, so it stays as it is rather than being changed unasked

## 2. Automated gates

- [x] Branch cut from `origin/main` at `0e0a1b8fe`; no `sync` needed
- [ ] `node scripts/gates.mjs` — n/a: one markdown file cannot affect typecheck, lint, test or build, and `check-docs-only.mjs` is what CI reads to skip the heavy jobs
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

n/a: no migration.

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-release-handover.mjs` still reports *the handover names 0.52.1*, which is the one mechanical check this file has
- [x] Boundary cases checked — **the paperwork budget is the boundary here: 149 lines against the stated limit of 150.** Three sections were rewritten shorter to pay for what was added, rather than letting the file grow
- [ ] Data persists / create-edit-delete / empty state / invalid input — n/a: a markdown file with no behaviour and no input

### Role access matrix

n/a: nothing is served or gated.

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: a handover is not a manual topic
- [ ] Translatable strings — n/a: an internal document, never shown to a shelter user
- [ ] Mobile viewport — n/a: not rendered anywhere
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect, no page reads this file; `check-release-handover.mjs` is what was run instead
- [x] Any shared file touched checked from a second, unrelated page — **no record file was added, renamed or removed**, so `scripts/lib/release-records.mjs` still resolves `0.52.1` as the newest record and the next release's range start is untouched
- [x] **Nothing that is still true was deleted.** Item 2 came off the outstanding list because it is done, but the fact it carried — that the runbook tells you to append to the Pi's `.env.local`, which does not exist there — was **moved into section 1 and named in `#rbdoc`'s entry in section 8**, not dropped
- [x] Nothing merged from `main` was broken by this branch — documents only

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item is closed by editing a handover
- [ ] Decision file — n/a: nothing novel decided; this records decisions already written up on `#bkloc`, `#cfdpi` and in the record's addendum
- [ ] `README.md` still accurate — n/a: unchanged
- [ ] **Release notes.** — n/a: nobody using the app would notice a handover; it is an internal document read by one chat, and no shipped behaviour changed
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure kept or added is one that was read back from the thing itself earlier today: 28 → 30 keys on the Pi's runtime file, 15 → 23 secrets on the Worker, the tagged `v0.52.1` deployment, and `status.json`'s own contents

## 8. Pre-production gate

**Nothing here is a gate: the work this document describes is finished and confirmed on production.**

- [x] Tested SHA recorded in the header
- [x] Deployed SHA matches the tested SHA — n/a as a gate; the release's own SHAs are recorded in the record
- [x] Smoke-tested on the deployed build — done earlier today: all six hosts read `0.52.1` on both endpoints after the Worker deploy, served by `pi`
- [ ] Timezone-sensitive behaviour — n/a: no logic here
- [ ] Boundary or banding change — n/a: none
- [x] **Evidence in this document is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: this PR serves nothing
- [x] Deploy safety lines read — recorded in the record and its addendum, not re-asserted here
- [x] Any new secret/env var exists in the production Cloudflare environment — **both Cloudflare names are now on the Worker and the Pi, read back rather than assumed**, which is the status this edit exists to record
- [x] Migration ordering — n/a: no migration in this PR
- [x] Rollback position — nothing to roll back: no code, no schema, no release entry

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none — the reason this PR exists | The handover's outstanding item 2 and section 3 described work that was finished and confirmed hours later | **Fixed here.** Item 2 is removed from the outstanding list (it is done), section 3 says the tile was confirmed, and the closure is recorded under *what is settled* so the next release manager does not re-derive it |
| 2 | low — carried, still unfiled | Dev's sign-in redirect allow-list still carries two production `/auth/callback` addresses | **Named as the one planner item NOT filed**, so it is visible rather than lost among the eight that are |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing. **Both presses this document used to be waiting on are done and confirmed by Lutan**, which is the change it records | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

Manual verification by: n/a: one internal markdown document — nothing is served, imported or rendered, so there is no screen this PR could change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-02
