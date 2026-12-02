# Test plan — release record 0.52.0

## Header

| | |
| --- | --- |
| Feature | The `0.52.0` release record, the rewritten release handover, and the cut plan's deploy answers |
| Branch | `claude/record-0-52-0` |
| Tested SHA | `e1f9b8b373ba7e60c5f4eaf208ca952f3796d55a` — the release this record describes, already deployed and verified. The production Worker was built from `6156113ca`, one documents-only commit later |
| Environments | none: documents only. The environments were verified by the release itself, before this PR existed |
| Author | Claude (release manager) |
| Date | 2026-12-02 |

## 1. Scope and risk

Four documents, no code:

- `docs/releases/2026-12-02-0-52-0.md` — the record of a release that **has already shipped**.
- `docs/release-handover.md` — rewritten for the next release manager.
- `docs/test-plans/cut-release-0-52-0.md` — its twelve outstanding `deferred:`/`pending:` deploy
  lines answered with what was measured, plus the header's Tested SHA.
- This plan.

- [x] Change is described in one sentence, and it matches what the runbook asks for — §8 of
  `docs/release-procedure.md` ("Record it") and rule 3, which puts the handover in the same PR
- [x] Files/areas touched listed — the four above, and nothing else
- [ ] Cards affected identified — n/a: documents. Nothing is served, imported or rendered, and no
  card, page, control or policy changes
- [x] Anything explicitly out of scope written down — the **18 `pending:` plans** and the five
  outstanding Lutan items are **named** in the record and handover, not acted on here. `#wsovr` was
  filed on the `backlog` branch during the release, not in this PR

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — `Current: the handover names 0.52.0`, against
  `docs/releases/2026-12-02-0-52-0.md` as the newest record
- [x] **Handover length — 149 lines against the 150-line limit** (`release-procedure.md` rule 4).
  **Inside the limit but at its edge, and that is said rather than hidden:** the first draft ran to
  **185 lines** and was rewritten to cite the record instead of restating it. The aim in the runbook
  is about 100; a release that met a new advisory, a moving `main` and a half-closed note did not get
  there, and the next editor should cut section 7 first
- [x] `node scripts/check-test-plan.mjs --base origin/main` — the way CI runs it, and clean
- [ ] `node scripts/gates.mjs` — n/a: no file in this PR is compiled, linted, tested or built. The
  release's own gates ran on the cut and were green on all four (`typecheck=0 lint=0 test=0 build=0`)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Read before merging,
  with `headSha` confirmed equal to the pushed head
- [ ] `npm run audit:register` — n/a: this PR changes no dependency file, so CI's `audit` job shows
  **skipped**, which is not a pass and is not meant to be. The release's own cut ran it for real

## 3. Schema and data

- [ ] Migrations — n/a: none. The release's seven (`0456`–`0462`) were applied and verified before
  this PR existed, and are recorded in it
- [ ] Existing rows still read correctly — n/a: no file in this PR touches a database
- [ ] Down-migration — n/a: nothing to undo
- [ ] Tenancy catalogue — n/a: no file in this PR touches a database. The release's before-and-after
  readings (`18 allowed, 1 stale` → `18 allowed, 0 stale`, predicted in advance) are recorded in it

## 4. Functional checks

- [x] **Every figure in the record was read from the command or log that produced it, not recalled** —
  the three Worker Version IDs, the three `strip-baked-env: removed 23`, the three per-environment
  Server Actions keys, the four-host `96670 bytes (CF MISS)`, the three `463 applied, 0 pending`
  drift reads, the icon sync's `536 unchanged, 0 updated, 8 created`, and the email's delivery time,
  subject, sender and body
- [x] **The one claim that could not be taken on trust was re-measured** — the production Worker's
  log names `6156113ca` while the Pis report `e1f9b8b37`. The record prints the `git log` and the
  empty `git diff --stat` beside it, so a later reader is not left to work out whether the release
  shipped twice
- [x] **The record's claims about what was NOT done are as prominent as what was** — *What this
  record cannot say* names seven, led by the fact that nobody has read the ten notes on a rendered
  page and that the `ws` assessment is a reachability argument with a stated residual
- [x] **One thing was read in the code before being written up as a fault, and turned out not to be
  one** — the email's subject names the shelter (*Lanna Care release 0.52.0*) while the sender names
  the platform (*CooperJaidee Production*). `src/lib/release-mail.ts` builds the subject from
  `names.shortName`; it is deliberate, so nothing was filed
- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: documents, with no surface and no state
- [ ] Role access matrix — n/a: nothing is gated by anything in this PR

## 5. Cross-cutting

- [ ] Timezone-sensitive behaviour — n/a: the record states times in UTC and marks them `Z`
- [ ] Translatable strings — n/a: internal documents, never shown to a shelter user
- [ ] Nav, manual, mobile viewport, browser console, network — n/a: no route, component or manual
  topic is touched
- [x] **Nothing in these documents names a person outside the project or a network value.** The two
  Cloudflare zone ids are truncated (`323637bc…`, `5025a0a9…`), secrets are counted and named but
  never valued, the stripped-var list is names only, and the Pi is referred to by role rather than by
  an address — **the repo is public**

## 6. Regression

- [x] The previous record (`docs/releases/2026-11-30-0-51-0.md`) is untouched; this is a new file
- [x] The handover is a rewrite, not an append — it is the delta since the `0.51.0` edition, and the
  items that edition listed as outstanding are marked **done** (`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`)
  rather than recopied
- [x] **No deploy `deferred:` line is left unanswered in the cut plan** — twelve answered; the only
  `pending:` lines that remain are the three that genuinely wait on a person, and they say so

## 7. Documentation

- [ ] **Release notes.** n/a: nobody using the app would notice a release record, a handover or a
  test plan's deploy answers. Nothing is served, imported or rendered
- [x] Backlog item ticked — n/a as a new tick in this PR: the follow-up this release found (`#wsovr`,
  the `ws` `overrides` bump) was filed on the `backlog` branch when it was found, which is where
  backlog edits belong
- [x] `docs/release-procedure.md` left unchanged on purpose — the runbook line this release earned
  for the second time (report progress; the fourteen-minute build; `tr -d '\0'` the UTF-16 log) is
  **named in the handover for the planner**, because a release ships what is already on `main` and a
  runbook change is its own stream
- [x] Commit messages say why, not just what
- [x] Claims here were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy gates — n/a: the release this records has already shipped and been verified, so there is
  no deploy ahead of this PR. **This is the one plan where that is literally true rather than a
  shorthand.** Every gate is answered, with evidence, in `docs/test-plans/cut-release-0-52-0.md`
  section 8 and in the record itself
- [x] Does this PR contain both a migration and code that reads it? — no: it contains neither
- [x] Rollback position — reverting this PR removes a record of something that happened. The
  release's own rollback position is stated in the record and in the cut plan

### Rollback

`git revert` this PR. It changes nothing that runs: the release stays deployed and verified either
way, and the only loss is the written record of it.

## Defects found

| # | Severity | What | Status |
| --- | --- | --- | --- |
| 1 | nit | The handover's first draft ran to **185 lines**, over the 150-line limit | **Fixed before the PR**: rewritten to 149 by citing the record rather than restating it. Recorded here because the limit is prose in the runbook and nothing enforces it, so the next editor will not be warned |
| 2 | — | Nothing else found in this PR | — |

The release's own four defects, and the one tooling fault, are in the record.

## Left for manual verification

| # | What to check | Where |
| --- | --- | --- |
| 1 | The ten notes render on `/releases`, read once as Admin and once as an ordinary login — seven are `admin: true`. **This also closes `0.50.0`'s eight and `0.51.0`'s fourteen**, so one reading settles 32 notes | `lannacareforanimals.org/releases` |
| 2 | That the release email reads well to its one recipient — the mechanical half (arrival, tag, sender, recipient, all ten notes legible) is checked and recorded | Lutan's inbox |
| 3 | The four System status tiles added at `0.51.0`, still unseen on production two releases running | `lannacareforanimals.org`, Settings → System status |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan,
  the three items above, none of which this PR changes

Manual verification by: n/a: documents only — nothing is served, imported or rendered, so there is no screen this PR could change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this plan instead
- [ ] Handed to the production release manager — n/a: the release manager wrote it

Result: pass
