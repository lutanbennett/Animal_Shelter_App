# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Correct `docs/pi-hosting.md`: the UPS watcher is uninstalled by Lutan's decision, not by oversight |
| Backlog item | `docs/backlog.md` → `#upsgp` (the one question that is genuinely open); `#upsdn` is closed and stays closed |
| Branch / worktree | `claude/ups-doc-fix` @ `C:\Development\Animal_Shelter_ups-doc-fix` |
| Dev server | not started — documents only |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/ups-doc-fix` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it rewrites two passages that read as though installing `ups-shutdown` were outstanding work, when Lutan closed `#upsdn` on 2026-12-01 deciding it stays uninstalled, and points instead at `#upsgp` for the part that is genuinely unsettled
- [x] Files/areas touched listed — `docs/pi-hosting.md` only, plus this plan. No code, no routes, no migrations
- [x] Cards affected identified — none: no page, route or permission is touched
- [x] Anything explicitly **out of scope** written down — it does not reopen `#upsdn`, does not install anything, and does not change the figures merged earlier today in PR #2382

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — all four skipped themselves on the docs-only diff, as CI's check job does. Run output, unedited:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no database change
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: nothing to apply

## 4. Functional checks

- [x] Happy path works end to end — the two passages were replaced and the diff is 12 insertions over 5 deletions in one file, which matches the two edits intended and nothing else
- [ ] Data persists — n/a: a document
- [ ] Create / edit / delete all exercised — n/a: a document
- [ ] Empty state renders sensibly — n/a: a document
- [x] Invalid input is rejected with a readable message, not a crash — the patch script refuses outright if either passage is not found verbatim, which is what caught a line-ending mismatch on the first attempt rather than silently writing nothing
- [ ] Boundary cases checked — n/a: no logic

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: a document in the repository | unchanged | unchanged |

- [x] Every login above tested — n/a: nothing in the app changes
- [x] A login that should not have access is blocked server-side — n/a: nothing in the app changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a shelter user does changes
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — n/a by nature; instead both edited passages were re-read in place, and the surrounding sections still read in order: the cut table, then this note, then the watcher's own material
- [x] Any shared file touched — none; `docs/pi-hosting.md` is read by people, not by code
- [x] Nothing merged from `main` during `sync` was broken by this branch — it changes prose in one document

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — nothing to tick. `#upsgp` is open and is the item this points at; `#upsdn` and `#upsbk` are closed and stay closed
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — no new file, deliberately. The decision being recorded is Lutan's of 2026-12-01, which already has `docs/decisions/2026-12-01-ups-shutdown-on-voltage.md` and `2026-12-01-ups-backstop-read.md`; this change only stops a document contradicting them
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. It is wording in a hosting document
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The claim that drove this change was read, not assumed: `#upsdn` is `- [x]` in `docs/backlog.md` and its title begins *"CLOSED 2026-12-01 BY LUTAN'S DECISION: leave the watcher uninstalled"*

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed from this PR
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — n/a: documents only
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only
- [ ] Timezone-sensitive behaviour proved — n/a: no logic and no dates derived at runtime; the timestamps in the section are unchanged by this PR
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no thresholds change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates line in section 2 and the diff stat in section 4 are both as the commands printed them
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: nothing is deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge restores the misleading wording and nothing else; no schema, no artifact and no runtime behaviour is involved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **important** | Wording merged earlier today (PR #2382) framed the uninstalled watcher as outstanding work, against a decision Lutan had already made and closed. A session acting on it could have installed something he ruled out | fixed here |
| 2 | low | An older line in the same file, predating today, read the same way | fixed here |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the change is wording, and the decision it records is Lutan's own, quoted from the backlog item that holds it | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — the list is empty: there is no surface for a person to look at, and the decision quoted is Lutan's own as recorded in `#upsdn`

Manual verification by: n/a: wording only, nothing to look at and no behaviour changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature: this PR deploys nothing and carries no migration

Result: pass
