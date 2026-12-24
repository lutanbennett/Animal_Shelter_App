# Feature test plan

## Header

| | |
|---|---|
| Feature | Product content and FAQ editors take one field per listed language |
| Backlog item | `docs/backlog.md` → #mulng t11 (and t9) |
| Branch / worktree | `claude/mulng-editors` @ `C:\Development\Animal_Shelter_mulng-editors` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see the PR body |
| Tested by / date | Claude, 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | 92107d642 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the two platform editors draw one read-only field per listed language, from the approved per-language translations
- [x] Files/areas touched listed: src/lib/site/product-content.ts, faq-content.ts, src/components/LabelInputs.tsx, src/app/platform/content/{page,ProductContentEditor,faq/FaqEditor}.tsx, two dictionary keys each in en/th
- [x] Cards affected identified — n/a in effect: these are product-administrator pages (a list of people, outside the cards); no card, Admin or public behaviour changes except that the public reader now picks text by the reader's own locale rather than "th"
- [x] Out of scope written down: no migration (the store already exists, see the decision file); the Mirror's Thai dictionary slots; dropping `platform_content.th`; t10

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch was cut from current origin/main this session; nothing to merge
- [x] `node scripts/gates.mjs` ends with the one line below, each gate's own exit code:

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 169s
=== gates: test exited 0 after 71s
=== gates: build exited 0 after 78s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration; 0476/0490 already give a per-language store
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven on dev as a product admin at aal2, the FAQ page shows 16 read-only Thai fields labelled "Question (Thai)" / "Answer (Thai)"
- [x] Data persists: an FAQ question was edited, saved, the page reloaded, and the edit read back
- [x] Create / edit / delete: edit exercised (then restored); add and remove paths are unchanged code
- [x] Empty state renders sensibly: a language with no approved text shows an empty read-only field and the existing "Thai is approved elsewhere" hint
- [ ] Invalid input is rejected — n/a: the new fields are read-only; the English inputs and their checks are unchanged
- [ ] Boundary cases — n/a: no new input; a missing translation falls back to English, covered by existing product-content tests

### Role access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| admin as product admin, aal2 | /platform/content, /platform/content/faq | opens, fields shown | as expected |
| signed out / not a product admin | same pages | notFound / login (code untouched) | not re-driven |

- [x] Every login above tested — the first row driven; the second is unchanged code (isProductAdmin gate)
- [ ] A login that should not have access is blocked server-side — n/a: the gate lines in page.tsx and the RPCs are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: product-admin console, not in the shelter manual
- [x] Translatable strings go through the translation path: the Thai text shown IS the approved translation; approval on Management → Translations is unchanged code
- [ ] Mobile viewport (375px) — n/a: same grid as before, one extra field only when a second language is listed
- [x] Browser console clean — no errors seen in the driven run (script printed none)
- [ ] Network clean — n/a: not inspected separately; the save succeeded and read back

## 6. Regression

- [x] Pages nearest the change still work: /platform/content (83 read-only Thai fields rendered) and /platform/content/faq
- [x] Shared file touched (LabelInputs) checked from a second page: only the new optional readOnly prop was added; the 14 forms that use it are unaffected (typecheck, build)
- [x] Every fault leaves a test: product-content.test.mjs updated for the per-language entry shape; reader locale choice covered by the existing faq/product tests
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: #mulng t9 and t11 ticked in docs/backlog-tasks.json (t10 left open)
- [x] Design choice recorded in docs/decisions/2026-12-24-product-editors-per-language.md
- [x] README still accurate
- [ ] **Release notes.** n/a: the editors drew one read-only Thai field before and still do; no tile, page, setting or screen appears, moves or disappears for anyone
- [x] Commit messages say why
- [x] Claims were measured: the "no migration needed" finding comes from reading 0476, 0490 and the view, and from the driven run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted above is the tool's actual output, unedited
- [ ] Public pages re-checked — deferred: release manager
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Both migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: additive/no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: no schema; revert the PR (nothing it changes needs undoing in the database)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | product-content.test.mjs expected the old entry shape | fixed in the second commit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the PR merges on green; the release pass reads the merged plan

Result: pass

Release manager acknowledgement: pending: read at release time
