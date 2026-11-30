# Test plan — release record 0.51.0

## Header

| | |
| --- | --- |
| Feature | The `0.51.0` release record, the rewritten release handover, and the cut plan's deploy answers |
| Branch | `claude/record-0-51-0` |
| Tested SHA | `b6b040336c834c76d14fa3c9a9109926c5b95083` — the release this record describes, already deployed and verified |
| Environments | none: documents only. The environments were verified by the release itself, before this PR existed |
| Author | Claude (release manager) |
| Date | 2026-11-30 |

## 1. Scope and risk

Three documents, no code:

- `docs/releases/2026-11-30-0-51-0.md` — the record of a release that **has already shipped**.
- `docs/release-handover.md` — rewritten for the next release manager, 125 lines.
- `docs/test-plans/cut-release-0-51-0.md` — its fifteen section-8 `deferred:` lines answered with
  what was measured, plus the header's Tested SHA and the record/handover lines in section 7.

- [x] Change is described in one sentence, and it matches what the runbook asks for — §8 of
  `docs/release-procedure.md` ("Record it") and rule 3, which puts the handover in the same PR
- [x] Files/areas touched listed — the three above, and nothing else
- [ ] Cards affected identified — n/a: documents. Nothing is served, imported or rendered, and no
  card, page, control or policy changes
- [x] Anything explicitly out of scope written down — the thirteen `pending:` plans and the
  outstanding values are **named** in the record and handover, not acted on here. Ticking `#cjpzn`
  was unnecessary: it was already ticked

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — `Current: the handover names 0.51.0`, against
  `docs/releases/2026-11-30-0-51-0.md` as the newest record
- [x] Handover length — **125 lines** against the 150-line limit
- [x] `node scripts/check-test-plan.mjs --base origin/main` — the way CI runs it
- [ ] `node scripts/gates.mjs` — n/a: no file in this PR is compiled, linted, tested or built. The
  release's own gates ran on the cut at `8d4d01365` and were green on all four
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Read before merging,
  with `headSha` confirmed equal to the pushed head

## 3. Schema and data

- [ ] Migrations — n/a: none. The release's six (`0450`–`0455`) were applied and verified before
  this PR existed, and are recorded in it
- [ ] Existing rows still read correctly — n/a: no file in this PR touches a database
- [ ] Down-migration — n/a: nothing to undo
- [ ] Tenancy catalogue — n/a: no file in this PR touches a database. The release's before-and-after
  readings (`17 allowed, 1 stale` → `18 allowed, 0 stale`) are recorded in it

## 4. Functional checks

- [x] Every figure in the record was read from the command or log that produced it, not recalled —
  the Worker Version IDs, the three `strip-baked-env: removed 23`, the Server Actions fingerprints,
  the asset byte counts, the secret count, the icon sync's `536 unchanged`, and the email's delivery
  time, subject and sender name
- [x] The record's claims about what was **not** done are as prominent as what was — "What this
  record cannot say" names the five, including that nothing behind a sign-in was clicked through on
  production and that the fourteen notes have not been read on a rendered page
- [x] The record does **not** report #1923's widened `DNS-RETRY` window as proven. No blackout
  occurred in any of the three deploys, so it is recorded as still unproven in the field
- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: documents, with no surface and no state
- [ ] Role access matrix — n/a: nothing is gated by anything in this PR

## 5. Cross-cutting

- [ ] Timezone-sensitive behaviour — n/a: the record states times in UTC and marks them `Z`
- [ ] Translatable strings — n/a: internal documents, never shown to a shelter user
- [ ] Nav, manual, mobile viewport, browser console, network — n/a: no route, component or manual
  topic is touched
- [x] **Nothing in these documents names a person outside the project or a network value.** The two
  Cloudflare zone ids are truncated (`323637bc…`, `5025a0a9…`), secrets are counted by name only,
  and the Pi is referred to by its mesh alias, not an address — the repo is public

## 6. Regression

- [x] The previous record (`docs/releases/2026-11-27-0-50-0.md`) is untouched; this is a new file
- [x] The handover is a rewrite, not an append — it is the delta since the `0.50.0` edition, and the
  three items that edition listed as outstanding are marked **done** rather than recopied
- [x] No `deferred:` line is left in the cut plan — all fifteen answered, `0` remaining

## 7. Documentation

- [ ] **Release notes.** n/a: nobody using the app would notice a release record, a handover or a
  test plan's deploy answers. Nothing is served, imported or rendered
- [x] Backlog item ticked — n/a as a new tick: `#cjpzn` was **already** ticked when this PR looked,
  and the record carries the proof that closed it (a two-zone purge, exit 0)
- [x] `docs/release-procedure.md` left unchanged on purpose — the runbook line this release earned
  (report progress; the fourteen-minute production build; the UTF-16 log read) is **named in the
  handover for the planner**, because a release ships what is already on `main` and a runbook change
  is its own stream
- [x] Commit messages say why, not just what
- [x] Claims here were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy gates — n/a: the release this records has already shipped and been verified, so there is
  no deploy ahead of this PR. **This is the one plan where that is literally true rather than a
  shorthand.** Every gate in this section is answered, with evidence, in
  `docs/test-plans/cut-release-0-51-0.md` section 8 and in the record itself
- [x] Does this PR contain both a migration and code that reads it? — no: it contains neither
- [x] Rollback position — reverting this PR removes a record of something that happened. The
  release's own rollback position is stated in the record and in the cut plan

### Rollback

`git revert` this PR. It changes nothing that runs: the release stays deployed and verified either
way, and the only loss is the written record of it.

## Defects found

| # | Severity | What | Status |
| --- | --- | --- | --- |
| 1 | — | None found in this PR | — |

The release's own five defects are in the record, led by the hour it spent reporting no progress.

## Left for manual verification

| # | What to check | Where |
| --- | --- | --- |
| 1 | The fourteen notes render on `/releases`, read once as Admin and once as an ordinary login — twelve are `admin: true`. **This also closes `0.50.0`'s eight**, so one reading settles 22 notes | `lannacareforanimals.org/releases` |
| 2 | The four new System status tiles show the right thing — UPS battery, Drive mirror, spare boot disk, credential expiry | `lannacareforanimals.org`, Settings → System status |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-11-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan,
  the two items above, neither of which this PR changes

Manual verification by: n/a: documents only — nothing is served, imported or rendered, so there is no screen to check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this plan instead
- [ ] Handed to the production release manager — n/a: the release manager wrote it

Result: pass
