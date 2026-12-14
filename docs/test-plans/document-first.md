# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Record Lutan's document-first vision as a decision file and a guiding section in `CLAUDE.md` |
| Backlog item | `docs/backlog.md` → none, on purpose: he gave it as *"not a backlog item in its own right but rather a guiding vision"* |
| Branch / worktree | `claude/document-first` @ `C:\Development\Animal_Shelter_document-first` |
| Dev server | not started — no runtime surface in this change |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/document-first` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it adds `docs/decisions/2026-12-14-document-first.md` and one `CLAUDE.md` section recording Lutan's document-first vision; he asked in chat for exactly these two things ("the decision file and the `CLAUDE.md` lines, in one PR")
- [x] Files/areas touched listed — `CLAUDE.md` (one new section inserted before `## Where am I?`) and `docs/decisions/2026-12-14-document-first.md` (new). No routes, no `worker/`, no migrations, no shared libs
- [x] Cards affected identified — none: no code, no page and no permission is touched. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — the vision itself is explicitly not work: no feature is built, no backlog item is filed, and no PR is gated by it. The decision file and the `CLAUDE.md` section both say so in their opening lines

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — all four gates reported, each skipped **by the gates script itself** on a docs-only diff, which is also what CI's check job does. Run output, unedited:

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
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, and no code reads any row differently
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime behaviour changes; the deliverable is two documents
- [ ] Data persists — n/a: nothing is written at runtime
- [ ] Create / edit / delete all exercised — n/a: no feature surface
- [ ] Empty state renders sensibly — n/a: no feature surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: no page, route or permission is touched | unchanged | unchanged |

- [ ] Every login above tested — n/a: no page, route or permission is touched by this change
- [ ] A login that should not have access is blocked server-side — n/a: no page, route or permission is touched by this change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: `src/app/NavLinks.tsx` untouched
- [ ] Manual updated — n/a: nothing a shelter user does changes, so there is no manual topic to write
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — n/a by nature, so instead the two documents themselves were re-read after writing: the `CLAUDE.md` section sits between *A button is shown only if the login's cards let it do that action* and *Where am I?*, both headings still present and unique, and the decision file's quote matches his message word for word including his own wording
- [x] Any shared file touched checked from a second, unrelated page — `CLAUDE.md` is read by sessions, not by the app; `grep -n "^## " CLAUDE.md` confirms every other section heading survived the insert and the anchor matched exactly once
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch adds one document and one prose section; it touches no file any merged work compiles against

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: he gave this explicitly as not a backlog item, so there is nothing to tick; the decision file records that framing in his own words so a later session does not file one
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-14-document-first.md`, which is the change
- [x] `README.md` still accurate — unchanged by this PR and still accurate; it describes how the app is run and deployed, none of which this touches
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. The change is two documents that only Claude sessions read; `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` and `worker/` are untouched
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The decision file makes one factual claim about the codebase — that no upload route reads a file's contents — and it was measured, not reasoned: `grep -rl "formData()" src/app/api --include=route.ts` gives eleven routes, and `grep -rn "arrayBuffer()\|Buffer.from" src/app/api --include=route.ts` gives zero, as does a grep for any route reaching the assistant or a model

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documents only, nothing is deployed from this PR
- [ ] Deployed SHA matches the tested SHA — n/a: documents only, nothing is deployed from this PR

### On the deployed build

- [ ] Deployed to test — n/a: documents only; no build artifact changes
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only; no build artifact changes
- [ ] Timezone-sensitive behaviour proved — n/a: no logic, no dates derived at runtime
- [ ] Boundary or banding change assertions — n/a: no thresholds, bands or boundaries
- [x] Evidence pasted into this plan is the tool's actual output, unedited — the gates block in section 2 is the run's own output, pasted unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: nothing is deployed from this PR
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed from this PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets or environment variables

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration and no code
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting the merge commit removes both documents and nothing else; no schema, no deployed artifact and no user-visible state is involved, so there is nothing a rollback would fail to cover

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the recorded vision says what he meant — the wording is his, but whether the four practical points under *What it means in practice* are the right reading of it is his call, not something Claude can verify | `docs/decisions/2026-12-14-document-first.md` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan reading back the four practical points in the decision file and saying whether they are the right reading of his vision

Manual verification by: pending: Lutan to confirm the four practical points are the right reading of his vision

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature, and stated for them anyway: this PR deploys nothing and carries no migration

Result: pass
