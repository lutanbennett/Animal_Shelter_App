# Feature test plan — record-0-58-0

## Header

| | |
|---|---|
| Feature | The `0.58.0` release record and the handover after it, plus a new runbook section: *Tell him where it is up to, at least every 15 minutes* |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/record-0-58-0` @ `C:\Development\Animal_Shelter_cut-release-0-58-0` (the cut's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | `88131d491` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three documents: the `0.58.0` record, the handover rewritten as a delta after it, and the runbook's new status-update section
- [x] Files/areas touched listed — `docs/releases/2026-12-18-0-58-0.md` (new), `docs/release-handover.md`, `docs/release-procedure.md`, this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) the two findings this release produced, which are filed on the `backlog` branch (`#rmaud` t11, `#emhld` t15) and **not fixed here**, because a release writes no commits; (b) `#orgcl`'s open question about *LCA Onsite blood work*'s 22 visits, which is the Desktop file's and not a release's

**The release was deployed and verified before this PR existed.** It is bookkeeping, not a gate, and must never be presented as one.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the branch was cut from `origin/main` at `88131d491` after the cut PR merged; nothing to merge in
- [ ] `node scripts/gates.mjs` — n/a: documents only. `check-docs-only.mjs` gates the heavy CI jobs on exactly this, and the runbook's paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — *"Current: the handover names 0.58.0"*
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [x] `--status` reviewed — **production and UAT both read 566 applied, 0 pending, checksums matching**, and `--drift` reports no drift on production, UAT **or** dev. Read after the apply and quoted in the record
- [ ] `--dry-run` reviewed — n/a: no migration in this PR; the release's 21 are in the record
- [ ] Applied to **dev** — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed — n/a: no migration in this PR
- [ ] Production apply plan stated — n/a: the release's apply is done and recorded

## 4. Functional checks

- [x] Happy path works end to end — every figure in the record was read from a command's own output and quoted, not recalled: the 21 `applying … ok` lines, both `--status` reads, the three `--drift` answers, the four deploy banners, the two mail lines, the eight `/api/version` answers
- [ ] Data persists — n/a: markdown
- [ ] Create / edit / delete — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — the handover is **142 lines** against the runbook's ceiling of ~100 and limit of 150 (paperwork rule 4), and the two durable things it would otherwise have recopied are promoted into the runbook instead

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing in this PR | documents are not served | n/a: no screen, no route, no card |
| exactly `bills` | nothing in this PR | as above | n/a: as above |
| signed out | nothing in this PR | as above | n/a: as above |

- [ ] Every login above tested — n/a: this PR adds no route, screen or gate
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual is for shelter users; these are release documents
- [ ] Translatable strings — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no screen
- [ ] Browser console clean — n/a: no screen
- [ ] Network clean — n/a: no screen

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: `/releases` is served from `src/lib/releases.ts`, untouched by this PR, and all eight hosts answered `0.58.0` after the deploy
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-procedure.md` is read by people, not code. **Its one factual claim was checked rather than assumed:** the `0.57.3` handover said it *"still carries 'A major release currently mails ONE person'"* and `git log -S` shows that sentence was removed at `4e2992f87`, 2026-12-17 — inside this release's range. **The stale gap is dropped rather than recopied**, which is the whole point of reading the file
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the branch is `origin/main` plus these documents

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a: by shape, a record closes no backlog item. The two findings are filed on the `backlog` branch (`#rmaud` t10 ticked and t11 filed, `#emhld` t15), where follow-ups belong
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the durable decisions of this release are each in their own stream's decision file; what this PR adds is the runbook section, which is the right home for a standing rule (paperwork rule 4: promote once, do not recopy)
- [x] `README.md` still accurate — untouched
- [ ] **Release notes.** — n/a: a release record and a handover are documents about a release that has already shipped; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** Three in this PR are worth naming because each could have been written plausibly and wrongly: the logo route's status, type, size and timing (`200 image/png`, 19,322 bytes, 0.49–1.02 s) rather than "it probably timed out"; the removal commit for the stale mail sentence rather than "someone must have fixed it"; and the Thai figure, which I had guessed at eight and measured at one note and eleven plans

## 8. Pre-production gate

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `88131d491`, and `main` did not move during the release
- [x] Deployed SHA matches the tested SHA — read from each deploy's own banner, not assumed: `built from 88131d491de5`, `checkout still the one cleared: 88131d491de5, tree clean.`, and the three Pi builds pinned `--ref 88131d491`
- [ ] Deployed to test — n/a: for this PR, documents are not deployed. The release's own test deploy is in the record
- [ ] Smoke-tested on `test.lannacare.org` — n/a: as above
- [ ] **Timezone-sensitive behaviour proved** — n/a: no logic in this PR
- [ ] **Both edges of a band and both sides of a boundary** — n/a: no boundary in this PR
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the record's fenced blocks are the deploy's own mail lines and the gates' own per-gate timings
- [ ] Public pages re-checked after a cache purge — n/a: for this PR — done for the release and recorded (both zones, exit 0, no hand step)
- [ ] `deploy: production → Supabase project <ref>` line read — n/a: for this PR — read for the release (`dbkodyyxxhtygxcxmfcu`)
- [ ] `strip-baked-env` seen in the deploy output — n/a: for this PR — **23 removed** on all four builds, recorded
- [ ] Any new secret/env var exists in production — n/a: this PR adds none
- [ ] **A migration and code that reads it in the same PR** — n/a: no migration
- [ ] `--env production --dry-run` clean — n/a: for this PR — run for the release and its one real refusal is the record's longest section
- [ ] A production backup is fresh — n/a: for this PR — the two one-way migrations are already applied and recorded
- [ ] Apply plan stated — n/a: the apply is done
- [ ] Rollback position stated — n/a: for this PR, reverting a document reverts a document. The release's rollback position, stated in the cut plan, is unchanged: additive code rolls back, **`0551` and `0558` do not**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **The release email's inline logo is broken for a shelter that has its own logo.** Found by Lutan on the two delivered mails, which is the only place it could have been found | **deferred to backlog** — `#rmaud` t10 ticked as checked-and-failed, t11 filed with every measurement already taken |
| 2 | low | `held_files.supplier_id` (`0565`) is a foreign key to suppliers that is neither `clinic_flag` nor on the supplier-side list, so `supplier-fk-flag` is red on production | **deferred to backlog** — `#emhld` t15. A list entry, not a schema change |
| 3 | low | **I gave Lutan no status for long enough that he asked twice**, the second time as a standing instruction | **fixed** — the runbook gains *Tell him where it is up to, at least every 15 minutes*, in this PR, and it is recorded as this release's avoidable cost rather than filed as a note |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **What the broken logo's `src` actually is in the received mail** — a `cid:` reference or an `https://…/api/shelter-logo?v=…` URL. **Those are different bugs** and the delivered message is the only place the answer lives | Lutan's inbox; feeds `#rmaud` t11 |
| 2 | **Thai wording across this release** — one of the 28 notes admits unread Thai and eleven test plans disclose it | a Thai speaker, on `test.lannacare.org` |
| 3 | **Settings → System status, the mirror tile** — this release publishes a note promising size, free space and a filling/full warning, and nobody has seen that page on production in seventeen releases | a person signed in as Admin on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three rows above; only the person who looked may tick this

Manual verification by: pending: row 1 is the one that matters and is one glance at a received email; rows 2 and 3 are this release's standing gaps

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager, and the release is already deployed and verified

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-18
