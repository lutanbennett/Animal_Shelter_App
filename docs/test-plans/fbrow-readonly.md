# Feature test plan

## Header

| | |
|---|---|
| Feature | Record, as a decision file, that the file browser is navigation and read only |
| Backlog item | `docs/backlog.md` → `#fbrow` (closed 2026-12-19 on the `backlog` branch) |
| Branch / worktree | `claude/fbrow-readonly` @ `C:\Development\Animal_Shelter_fbrow-readonly` |
| Dev server | n/a: documents only, nothing to run |
| PR | see the PR this plan is committed to |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/fbrow-readonly` at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new file in `docs/decisions/` recording Lutan's 2026-12-19 ruling that the file browser never gains drag and drop, delete, move, rename or multi-select
- [x] Files/areas touched listed — `docs/decisions/2026-12-19-file-browser-is-read-only.md` (new) and `docs/test-plans/fbrow-readonly.md` (this plan). No route, no `worker/`, no migration, no shared lib
- [x] Cards affected identified — none. The decision changes no grant and no check; it records a design constraint. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — the file does not change the Files page, the card rules on `file_index`, or any upload path. It is a record, not a code change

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

- [ ] Every login above tested — n/a: the change adds no route and alters no check, so there is nothing for a login to reach
- [ ] A login that should not have access is blocked server-side — n/a: no route added or changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes what a user can do, and no behaviour changed
- [ ] Translatable strings — n/a: no user-facing string added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — n/a by inspection is not claimed here: nothing executes this file, and no source file imports from `docs/`. Verified that the diff touches only `docs/`
- [ ] Any shared file touched — n/a: no shared file touched
- [ ] **Every fault leaves a test.** — n/a: this change fixes no fault. It records a design constraint, and no automated test can assert "a future stream did not add drag and drop"
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#fbrow` was closed on the `backlog` branch (commit `870d1ab7e`) and is already on `main`; re-ticking it here would conflict
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-19-file-browser-is-read-only.md`. That file *is* this change
- [x] `README.md` still accurate — unchanged and unaffected
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator could notice. No page, tile, setting or behaviour changes; this is a note to future developers
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The decision file quotes Lutan verbatim and names the files it constrains; the only factual claims in it (where the Files page lives, what stage 3 was, which decisions it leaves untouched) were read from the repository, not recalled

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no code, no clock
- [ ] Boundary or banding change — n/a: no logic changed
- [ ] Evidence pasted into this plan is the tool's actual output — n/a: the only tool output pasted is the `gates.mjs` run above, unedited
- [ ] Public pages re-checked after a cache purge — n/a: no page changed
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added
- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: a documents-only change needs no rollback; reverting the commit removes the file and nothing else

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none found | — |

## Left for manual verification

Nothing. The change is one markdown file in `docs/decisions/`, with no surface for a person to look at.

Result: pass

Automated checks by: Claude  Date: 2026-12-19
Manual verification by: n/a: documents only, no UI surface and no behaviour change  Date: 2026-12-19
