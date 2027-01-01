# Feature test plan: unnamed photos with a zone, type and video

## Header

| | |
|---|---|
| Feature | Unnamed photos: zone, type and video on Add photos and Who's in the photo |
| Backlog item | `docs/backlog.md` → #phzon t2, #phtyp t2 |
| Branch / worktree | `claude/photos-unnamed` @ `C:\Development\Animal_Shelter_photos-unnamed` |
| Dev server | port 3007 |
| PR | see GitHub |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | b37b7069f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a photo or video with no animal's name can be filed against a zone and as Foster or Adoption, and the naming queue shows the zone, type and note and files it in that folder.
- [x] Files/areas touched listed: `src/app/photos/add/`, `src/app/photos/approve/`, `src/app/api/photos/pending/` (and new `videos/start`, `videos/finish`), `src/lib/photos/`, `src/lib/uploads/resumable-video.ts`, `src/lib/google/drive.ts`, dictionaries, manual, release notes
- [x] Cards affected identified: Add photos' filing cards (`photos.shelter_add`, `photos.resident_publish`) and `photos.approve`; Admin unchanged; signed out reaches nothing new
- [x] Anything explicitly **out of scope** written down: loading Sam's and Teresa's photos (t3 of each), any migration, the deceased-photo lock

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 121s
=== gates: test exited 0 after 120s
=== gates: build exited 0 after 79s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `apply-migrations --status` — n/a: no migration
- [ ] `apply-migrations --dry-run` — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no schema change; 0679's columns already exist with defaults
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: 0679 is already merged and is the release manager's

## 4. Functional checks

- [x] Happy path works end to end: driven Chrome on dev, an Adoption video added to "Main Zone - Blue" as Somewhere in this zone, then named in Who's in the photo
- [x] Data persists: the `attachments` row read back as `sub_folder` Adoption, `media_kind` video
- [x] Create / edit / delete all exercised: created a photo and a video, assigned the video; discard is unchanged code
- [ ] Empty state renders sensibly — n/a: the queue's and chooser's empty states are unchanged
- [ ] Invalid input is rejected with a readable message — n/a: the photo route's refusals are moved unchanged into `pending-target.ts`; the video refusals were read, not driven
- [x] Boundary cases checked: a suggestion list over the long-list threshold (lowered to 3 for the run, then restored) filtered to one name; a zone with nobody in it

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| `add_photos,publish_resident_photos,approve_photos,view_residents,enclosures` | Add photos, Who's in the photo | Shelter, Foster, Adoption offered without a name | as expected |
| transient `management` role | Add photos | Shelter and Medical only | as expected |
| signed out | pages redirect | 307 | as expected |

- [ ] Every login above tested — n/a: a Shelter-only login and Admin were not driven; the server checks are the same `photoCategoriesFor` test as before
- [ ] A login that should not have access is blocked server-side — n/a: not driven; both video routes call `mayFilePending` before any Drive call, as the photo route does

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the dictionaries (English, Thai, Lao); the Thai and Lao wording has not been checked by a speaker
- [x] Mobile viewport (375px): no overflow on Add photos or the queue (`scrollWidth - innerWidth` was 0), screenshots looked at
- [ ] Browser console clean — n/a: the driven run logged 404 resource lines whose addresses were not captured (most likely thumbnails Drive had not made yet); not established
- [ ] Network clean — n/a: same 404 lines as above

## 6. Regression

- [x] The pages nearest the change still work: Add photos photo upload to a zone, Photos to approve tab "who"
- [x] Any shared file touched checked from elsewhere: the gates' build and tests cover the dictionaries and `drive.ts` (one optional field and one new method)
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch (the merge touched backlog files only)

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json`; both items stay open for their t3
- [x] Decision file added: `docs/decisions/2027-01-01-unnamed-photo-videos-and-zone-screens.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`, tagged by card
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org (include one video with no name) — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no new date logic; dates come from `todayIso()` as before
- [ ] Boundary or banding assertions — n/a: no dated or permission band changed
- [x] Evidence pasted into this plan is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Project ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and code in one PR — n/a: no migration here
- [ ] Production dry run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated: redeploy the previous SHA; no schema to revert. Unnamed videos already filed stay as pending rows, which the previous queue would draw as a picture.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium, existing | "Assign and approve" leaves the row unapproved while saying approved | accepted here; recorded in the 0679 decision, for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Add a real phone video with no name, then name it | Add photos, Who's in the photo, on a phone |
| 2 | Thai and Lao wording | same screens |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a phone video on a real phone, and the Thai and Lao wording

Manual verification by: pending: a phone video on a real phone, and the Thai and Lao wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: happens at release

Result: pass with accepted defects

Release manager acknowledgement: pending: release  
