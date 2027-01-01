# Feature test plan: pgown-words

## Header

| | |
|---|---|
| Feature | Trial: `/adopt` is sent only the wording it uses |
| Backlog item | `docs/backlog.md` → `#pgown` t6 (left open: his answer decides the rest) |
| Branch / worktree | `claude/pgown-words` @ `C:\Development\Animal_Shelter_pgown-words` |
| Dev server | `next build` + `next start --port 3007` (the change only acts in a built app) |
| PR | |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 453c1c8e7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: on one public page the browser is sent only the wording that page uses, with figures before any more is done
- [x] Files/areas touched listed: `src/lib/i18n/I18nProvider.tsx`, `src/lib/i18n/page-words.ts` and its test, `scripts/build-content.mjs`, `.gitignore`
- [x] Cards affected identified: none; the page is public and no access rule is touched
- [x] Anything explicitly **out of scope** written down: every other page keeps the whole file; no dictionary text changed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 158s
=== gates: lint exited 0 after 256s
=== gates: test exited 0 after 159s
=== gates: build exited 0 after 122s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `/adopt` and `/th/adopt` on the built app hydrate, three cards drawn, no page errors, slow and fast connection, three rounds each
- [ ] Data persists — n/a: nothing is saved by this change
- [ ] Create / edit / delete — n/a: no records involved
- [ ] Empty state — n/a: wording delivery only, the page's content is unchanged
- [ ] Invalid input — n/a: no input added
- [x] Boundary cases checked: `/adopt?species=Dog`, the `/th/` address, leaving for another public page and pressing Back

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/adopt` | page as before | pass |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: a public page, no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing a person does differently
- [x] Translatable strings go through the translation path: no string added or changed
- [ ] Mobile viewport (375px) — n/a: no layout change
- [x] Browser console clean on the pages driven
- [ ] Network clean — n/a: responses were timed and sized, status codes were not collected

## 6. Regression

- [x] The pages nearest the change still work: `/our-work` (English and Thai), reached from `/adopt`, loads the whole file
- [x] Any shared file touched checked from a second page by loading it: the provider, on `/our-work`
- [ ] Every fault leaves a test — n/a: no fault fixed; `src/lib/i18n/page-words.test.mjs` guards the new list
- [x] Nothing merged from `main` during `sync` was broken: it was already up to date

## 7. Documentation

- [ ] Backlog item ticked — n/a: t6 stays open for his answer; a note of the result is on the task
- [x] Non-obvious design choices added: `docs/decisions/2026-12-31-pgown-wording-trial.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims were measured: figures from the runs in the decision file, with their limits stated

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org`, `/adopt` in English and Thai, buttons respond — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing depends on the date
- [ ] Boundary or banding assertions — n/a: no threshold
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked after a cache purge — deferred: release manager
- [ ] Deploy safety lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position stated: purely code; redeploying the previous commit restores the whole-file load

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing looks different, so there is nothing for a person to look at

Manual verification by: n/a: nothing looks different on screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR body links this file
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
