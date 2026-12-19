# Feature test plan

## Header

| | |
|---|---|
| Feature | Backlog manager handover, edition 8 — the delta for the 2026-12-19 round |
| Backlog item | `docs/backlog.md` → n/a: a handover is not backlog work and has no item |
| Branch / worktree | `claude/backlog-handover-8` @ `C:\Development\Animal_Shelter_backlog-handover-8` |
| Dev server | n/a: documents only, nothing to run |
| PR | see the PR this plan is committed to |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/backlog-handover-8` at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — rewrites `docs/backlog-handover.md` as edition 8, a delta against 7, for the next backlog-manager chat
- [x] Files/areas touched listed — `docs/backlog-handover.md` (rewritten) and `docs/test-plans/backlog-handover-8.md` (this plan). No route, no `worker/`, no migration, no shared lib
- [x] Cards affected identified — none. A handover grants nothing and is read by one chat
- [x] Anything explicitly **out of scope** written down — editions 1–7 are not amended; they stay in git history and the delta says so in its opening lines

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` four gates all `0` — n/a: the diff is documents only, so `gates.mjs` skipped all four by design, exactly as CI's `check` job does. Its actual output:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime surface, the change is one markdown file
- [ ] Data persists — n/a: no runtime surface
- [ ] Create / edit / delete all exercised — n/a: no runtime surface
- [ ] Empty state renders sensibly — n/a: no runtime surface
- [ ] Invalid input is rejected — n/a: no runtime surface
- [ ] Boundary cases checked — n/a: no runtime surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | n/a: no route added or changed |
| exactly `files_browse` | nothing new | unchanged | n/a: no route added or changed |
| signed out | nothing new | unchanged | n/a: no route added or changed |

- [ ] Every login above tested — n/a: the change adds no route and alters no check
- [ ] A login that should not have access is blocked server-side — n/a: no route added or changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual is for shelter users; a handover is for the next Claude chat
- [ ] Translatable strings — n/a: no user-facing string added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — verified the diff touches only `docs/`; nothing imports from there
- [ ] Any shared file touched — n/a: no shared file touched
- [ ] **Every fault leaves a test.** — n/a: this change fixes no fault. A handover records lessons, and no automated test can assert that the next chat read them
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover has no backlog item
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the handover records no design decision; the one decision made this round (the file browser is read only) already has its own file from PR #2548
- [x] `README.md` still accurate — unchanged and unaffected
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator could notice. It is an internal document read by one chat
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** Every factual claim in the handover is from this round's own record: the Pi's backup log line, the `--status` output, the export route's shared `listQuery` call, the 409 on the artifact publish, the commit-msg hook's refusal, and the `gates.mjs` output above. Lutan's words are quoted verbatim

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — n/a: nothing is deployed by this change
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed by this change
- [ ] Deployed to test — n/a: nothing is deployed by this change
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing is deployed by this change
- [ ] Timezone-sensitive behaviour proved — n/a: no code, no clock
- [ ] Boundary or banding change — n/a: no logic changed
- [ ] Evidence pasted into this plan is the tool's actual output — n/a: the only tool output pasted is the `gates.mjs` run above, unedited
- [ ] Public pages re-checked after a cache purge — n/a: no page changed
- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added
- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: a documents-only change needs no rollback; the previous edition is in git history, which is where every earlier edition already lives

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none found | — |

## Left for manual verification

Nothing. One markdown file, no surface for a person to look at.

Result: pass

Automated checks by: Claude  Date: 2026-12-19
Manual verification by: n/a: documents only, no UI surface and no behaviour change  Date: 2026-12-19
