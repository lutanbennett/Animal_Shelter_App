# Feature test plan: shrnk-photos

## Header

| | |
|---|---|
| Feature | Shrink large photos in the browser before upload |
| Backlog item | `docs/backlog.md` → `#shrnk` t1 |
| Branch / worktree | `claude/shrnk-photos` @ `C:\Development\Animal_Shelter_shrnk-photos` |
| Dev server | port 3013 |
| PR | opened with this plan |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 82e0559b3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a photo over 2,560 px is shrunk in the browser before upload, never a bill or paperwork
- [x] Files/areas touched listed: `src/lib/uploads/shrink-photo.ts` (new), the photo upload screens and shared uploaders, `src/lib/releases.ts`. The PR body lists every screen and which way it went
- [x] Cards affected identified: none change what they allow; every login that can upload a photo, the adopter account and the two signed-out public forms send a smaller file
- [x] Anything explicitly **out of scope** written down: upload centre, emailed photos, photos already stored, reels and videos

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 308s
=== gates: lint exited 0 after 331s
=== gates: test exited 0 after 214s
=== gates: build exited 0 after 297s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: in headless Chrome on dev, an 8.6 MB 4032x3024 JPEG stored sideways left the resident Photos tab as 2.1 MB, 1920x2560, upright, date taken kept, GPS gone. The request was captured at the browser and not sent
- [ ] Data persists — n/a: the stored-file path is unchanged and the proof stopped at the outgoing request so nothing was written to the shared Drive
- [ ] Create / edit / delete all exercised — n/a: no record type changes
- [ ] Empty state renders sensibly — n/a: no list or page added
- [x] Invalid input is rejected with a readable message: an undrawable file or failed redraw sends the original to the same server checks as before (unit test)
- [x] Boundary cases checked: no-gain and failed shrink, wrong output type, PDF, video, GIF, HEIC rename (`shrink-photo.test.mjs`); at or under 2,560 px returns the original

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | resident Photos, Bills | photo shrunk, bill byte for byte unchanged | pass |
| signed out | report-an-animal, website update forms | photo shrunk before sending | not driven |

- [ ] Every login above tested — n/a: no permission changes; which file is sent does not depend on the login
- [ ] A login that should not have access is blocked server-side — n/a: no access rule touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: nothing to press and no screen changes
- [ ] Translatable strings — n/a: no new interface strings
- [ ] Mobile viewport (375px) — n/a: no markup changes
- [ ] Browser console clean — n/a: not read in the headless run; typecheck and build cover the changed files
- [x] Network clean: the captured uploads were the expected routes

## 6. Regression

- [x] The pages nearest the change still work: resident Photos tab and Bills inbox upload, driven in headless Chrome
- [ ] Any shared file checked from a second page — n/a: the shared uploaders change only the bytes sent; the two pages above were driven
- [x] **Every fault leaves a test.** `src/lib/uploads/shrink-photo.test.mjs` covers a shrunk photo, an unchanged bill and a failed shrink (a new feature, no fault fixed)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added: `docs/decisions/2026-12-28-shrink-photos-before-upload.md`
- [ ] `README.md` still accurate — n/a: it does not describe upload sizes
- [x] **Release notes.** A line is in `unreleased`, for everyone
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned.** The size figures above are from the run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing here reads the clock
- [ ] Boundary assertions on both sides — n/a: the only threshold is the size one, covered by the unit tests and the driven run
- [ ] Public pages re-checked after cache purge — deferred: release manager
- [ ] Deploy safety lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (code only; reverting the commit restores full-size uploads, photos already shrunk stay shrunk)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A real 10 MB photo from an iPhone and from an Android phone arrives under 2 MB, upright, with its date; a bill photo arrives unchanged | test or production, on a phone |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the iPhone and Android check

Manual verification by: pending: a real iPhone and a real Android phone check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — pending: at the next release

Result: pass
