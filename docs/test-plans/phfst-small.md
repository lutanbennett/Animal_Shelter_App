# Feature test plan: phfst-small

## Header

| | |
|---|---|
| Feature | Small pictures ask for small copies |
| Backlog item | `docs/backlog.md` → `#phfst` t1 |
| Branch / worktree | `claude/phfst-small` @ `C:\Development\Animal_Shelter_phfst-small` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | ee4570f91 |

## 1. Scope and risk

- [x] Change is described in one sentence: every picture drawn small asks the photo route for a width, and it matches `#phfst` t1
- [x] Files/areas touched listed: image call sites under `src/app` and `src/components`, `src/lib/google/drive-client.ts`, `src/lib/site/product-content.ts`
- [x] Cards affected identified: none change; only the address of pictures already shown. Admin and the signed-out public get smaller files
- [x] Out of scope written down: caching and `logo-worker/` (t2), logos, QR codes, full-size views

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at `0`

```
=== gates: typecheck exited 0 after 136s
=== gates: lint exited 0 after 334s
=== gates: test exited 0 after 148s
=== gates: build exited 0 after 433s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: an enclosure and a contact page on dev load their pictures with a width, status 200
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: no write path changed
- [ ] Empty state — n/a: the no-photo placeholders are untouched
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: the one new helper's non-photo addresses are covered by the unit test

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | enclosure and contact pages | pictures load at a width | pass |

- [ ] Every login above tested — n/a: no access rule changed; the route checks a sized request the same way as an unsized one
- [ ] A login without access is blocked server-side — n/a: the route's checks are unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: nothing a person does changed
- [ ] Translatable strings — n/a: none added to the app's dictionaries
- [ ] Mobile viewport — n/a: no layout or class changed, only image addresses
- [ ] Browser console clean — n/a: driven headless for sizes; no script behaviour changed
- [ ] Network clean — pending: the product pictures answered 502 on dev with and without a width (no platform Drive account here); look at them after release

## 6. Regression

- [x] Nearest pages work: enclosures list and one enclosure, contacts list and one contact
- [ ] Shared file checked from a second page — n/a: `drive-client.ts` only gained a function; the build compiles every importer
- [x] **Every fault leaves a test.** `src/lib/small-pictures.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken: it was already up to date

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item stays open for t2; t1 is ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-27-small-pictures-ask-for-small-copies.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the sizes below are a run on dev

Measured on dev, bytes, WebP accepted:

```
/api/photos/10-ES1…?w=400 after 200 image/webp 20986 | before 200 1443507
ENCLOSURE /enclosures/aa8bf200-4cf3-5093-a1b6-62eb62e41cd3 images 1 before 1443507 after 20986
  /api/photos/1MM9gc…?w=160 after 200 image/webp 2036 | before 200 5417
CONTACT /contacts/b9200bd8-88d2-4634-b08a-f461498cc660 images 1 before 5417 after 2036
```

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates involved
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [ ] Evidence is the tool's output — n/a: no section 8 evidence yet
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy line ref matches production — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager (a redeploy of the previous SHA; nothing stored changes)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The product site's main picture loads and looks sharp | `/platform/cooper` and `/platform/about` |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: the product picture by eye after release

Manual verification by: pending: the product picture by eye after release

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own files
- [ ] Handed to the production release manager — pending: release

Result: pass

Release manager acknowledgement: pending: release
