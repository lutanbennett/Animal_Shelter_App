# Feature test plan: rmaud-attach

## Header

| | |
|---|---|
| Feature | release mail relay accepts inline images; deploy sends the logo inline |
| Backlog item | `docs/backlog.md` → #rmaud, tasks t7 and t8 |
| Branch / worktree | `claude/rmaud-attach` @ `C:\Development\Animal_Shelter_rmaud-attach` |
| Carries a migration? | no |
| Tested at SHA | 63e0e4f2f |

## 1. Scope and risk

- [x] Change is described in one sentence: the live send binding is documented to carry inline attachments, so the relay accepts `inline` images and deploy.mjs inlines the logo, falling back to the URL
- [x] Files touched: `worker/release-mail.mjs` (+ test), `scripts/lib/release-mail-inline.mjs` (+ test), `scripts/deploy.mjs`, backlog tasks, one decision file
- [ ] Cards affected — n/a: no card, no page; only the release mail the deploy script sends
- [x] Out of scope: the audience question, anything under `src/app/`, any live send (none made)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in
- [x] `node scripts/gates.mjs` ends with the lines below, as printed

```
=== gates: typecheck exited 0 after 71s
=== gates: lint exited 0 after 155s
=== gates: test exited 0 after 94s
=== gates: build exited 0 after 347s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema

## 4. Functional checks

- [x] Worker test: `inline` reaches `send()` as `attachments` with disposition inline and contentId; no `inline` leaves `send()` unchanged; a non-image is refused 400
- [x] Helper test: a fetched logo becomes `cid:` plus one inline image; a 404, a non-image and a thrown fetch each leave the mail untouched
- [ ] Role access matrix — n/a: no UI surface; the relay still demands the service-role bearer token
- [ ] A real delivery — pending: no live send was made (docs settled the field names); the next mailing release shows whether the image displays (#rmaud t10)

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [x] Existing release-mail Worker tests still pass (8 of 8 in the two touched test files)

## 7. Documentation

- [x] #rmaud t7 and t8 ticked in `docs/backlog-tasks.json`
- [x] Decision recorded in `docs/decisions/2026-12-18-release-mail-inline-logo.md`
- [ ] README — n/a: not affected
- [ ] **Release notes.** n/a: the Worker must be deployed before a mailing release uses it; no user-visible change until then

## 8. Pre-production gate

- [ ] Pre-production gate — deferred: release manager; the Worker deploy carries this, and the first mailing release proves the image

## Left for manual verification

| What | Why |
|---|---|
| The logo shows inline in a delivered release mail | not sent live; first mailing release |

Result: pass

Automated checks by: Claude  Date: 2026-12-18
Manual verification by: pending: the first delivered release mail with an inline logo
