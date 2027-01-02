# The photo standard, and every page that still falls short of it

Written 2027-01-02 for `#phstd` t1. This is the project's design rule for any page that shows photos; the
later `#phstd` tasks (t2, t3, t5–t7) work from the table below.

## The five rules

A page that shows photos must:

1. **Check access once for the page, not for each picture.** The page reads its rows (RLS has already said
   the login may see them) and hands the file ids to `rememberPageFiles()` (`src/lib/photos/page-files.ts`).
   The photo route then answers those files from that note instead of asking the database per picture. Where
   a page cannot do that, the Pi's grouped check (`src/lib/photos/access-batch.ts`) is the fallback.
2. **Show at most one page of photos at a time.** A long list is paged with `src/lib/photos/queue-paging.ts`
   (`QUEUE_PAGE_SIZE`, `queueRows`) and drawn with a pager such as `src/app/photos/approve/QueuePager.tsx`,
   never drawn whole.
3. **Give every picture a size before it loads**, so the page does not jump and lazy loading
   ("load when scrolled to") works: `width`/`height` on the image, or `fill` inside a box with a fixed size
   or `aspect-ratio`.
4. **Use small copies in grids, a large one only when opened:** `driveImageUrl(id, <PHOTO_WIDTHS size>)`
   (`?w=`) for thumbnails; the original only in a viewer the person opened.
5. **Ask the database only about rows already filtered to the shelter**: every query that finds photos
   carries the shelter filter (the per-shelter policies from `0392`, or an explicit `shelter_id`), so no
   check runs over another shelter's rows.

And one rule about the response, settled with t4: a private photo may be kept **by the browser only**, for
5 minutes (`private, max-age=300`), never by a shared cache; see
`docs/decisions/2027-01-02-private-photos-cached-five-minutes.md`.

## The page list

**How it was built.** `git grep -lE "driveImageUrl|api/photos" -- src` (127 files once tests and the photo
library itself are left out; the task's figure of 113 was an earlier count), plus `src/app/photos/approve`,
which draws its photos through queue components. **Rows marked READ were read by eye. Every other row is
INFERRED by a scan of that one file** (script in the PR, not committed), so treat it as a lead, not a verdict:

- R1 `yes` = the file calls `rememberPageFiles`. Only one page does.
- R2 `yes` = the file pages or limits (`QueuePager`, `queueRows`, `.range(`, `.limit(`). A component's `no`
  may be paged by the page that calls it.
- R3 `yes` = an image with `width`/`height`, `fill`, or an aspect-ratio/size class.
- R4 `yes` = `driveImageUrl` is given a width or the URL carries `w=`; `no` = called with no width;
  `?` = builds `/api/photos` links by hand (width not read).
- R5 `yes` = an explicit `shelter_id` filter; `RLS` = it queries and relies on the per-shelter policies
  (meets the rule as long as those hold); `n/a` = the file queries nothing (its caller does).

"(component)" rows are shared pieces; the page that uses them inherits their gaps.

### Read by eye

| Page | File | R1 once | R2 paged | R3 sized | R4 small | R5 shelter |
|---|---|---|---|---|---|---|
| `/photos/approve` | `src/app/photos/approve/page.tsx` | yes | yes | not read (in queue components) | not read | RLS |
| `/medical/photos` | `src/app/medical/photos/page.tsx` | no | no (one resident's picker) | yes (`fill` in 96 px box) | yes (400) | RLS |
| (all private photos) | `src/lib/photos/serve-photo.ts` | answers from the note when present | — | — | — | — |

**Owned by other streams in this batch — listed, not fixed here:** the clinic and vet visit pages
(`/clinic-visits/[id]`, `/upcoming-visits`, `pgfx5-build`) and the timeline (`rtmln-hover`). Their rows are
in the table below like any other.

### Inferred by scan

| Page | File | R1 once | R2 paged | R3 sized | R4 small | R5 shelter |
|---|---|---|---|---|---|---|
| (component) | `src/app/AddFileForm.tsx` | no | no | no | ? | RLS |
| (component) | `src/app/admin/origins/[id]/OriginMedia.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/admin/shop/ShopLinksEditor.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/DonationChannels.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/admin/website/FeaturedResident.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/GalleryPhotos.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/HeroPhoto.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/PagePhotoCard.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/PublishedProjects.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/admin/website/ShelterLogo.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/adopt/PublicHeader.tsx` | no | no | no | no | n/a |
| (component) | `src/app/adopt/[id]/PhotoGallery.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/api/blood-tests/[id]/attachments/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/clinic-visits/[id]/report/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/documents/[fileId]/route.ts` | no | no | no | ? | RLS |
| (component) | `src/app/api/events/[id]/photos/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/maintenance/[id]/attachments/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/medical/residents/[id]/photos/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/merch/photos/route.ts` | no | no | no | no | n/a |
| (component) | `src/app/api/origins/[id]/photos/route.ts` | no | no | no | no | RLS |
| (component) | `src/app/api/outreach/[id]/photos/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/photos/pending/route.ts` | no | no | no | ? | RLS |
| (component) | `src/app/api/photos/pending/videos/start/route.ts` | no | no | no | ? | n/a |
| (component) | `src/app/api/photos/shelter/[id]/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/procedures/[id]/attachments/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/projects/[id]/photos/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/residents/[id]/photos/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/shelter-logo/route.ts` | no | no | no | ? | n/a |
| (component) | `src/app/api/uploads/[id]/attach/route.ts` | no | yes | no | no | RLS |
| (component) | `src/app/api/vet/file/[shelterId]/[fileId]/route.ts` | no | no | no | ? | n/a |
| (component) | `src/app/api/videos/[fileId]/route.ts` | no | no | no | ? | n/a |
| (component) | `src/app/bills/list/bill-card.tsx` | no | no | no | no | RLS |
| (component) | `src/app/campaigns/[id]/AppealGallery.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/clinic-visits/[id]/ReportSection.tsx` | no | no | yes | yes | RLS |
| (component) | `src/app/clinics/[id]/ClinicHub.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/contacts/[id]/ContactHub.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/donate/DonateWays.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/enclosures/[id]/EnclosureHub.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/enclosures/playing-cards/CardFace.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/enclosures/playing-cards/SheetBuilder.tsx` | no | no | yes | yes | RLS |
| (component) | `src/app/maintenance/[id]/MaintenanceJobView.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/management/campaigns/AppealPhotosEditor.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/management/events/EventPhotos.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/management/medications/actions.ts` | no | yes | no | ? | RLS |
| (component) | `src/app/management/shelter-friends/FriendsOrder.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/management/shelter-friends/ShelterFriendCard.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/management/tax-pack/export/route.ts` | no | no | no | no | n/a |
| (component) | `src/app/medical/ResidentPicker.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/medical/weight/WeighFirstList.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/memes/MemeForm.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/memes/MemeLibrary.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/memes/[id]/MemeView.tsx` | no | no | yes | no | n/a |
| (component) | `src/app/our-work/[id]/StoryGallery.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/outreach/[id]/edit/OutingPhotos.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/photos/add/AddPhotosFlow.tsx` | no | no | yes | ? | RLS |
| (component) | `src/app/photos/add/uploadPending.ts` | no | no | no | ? | n/a |
| (component) | `src/app/photos/approve/ApproveQueue.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/photos/approve/EventPhotoQueue.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/photos/approve/OriginMediaQueue.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/photos/approve/PendingQueue.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/photos/approve/ProjectPhotoQueue.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/platform/content/ProductContentEditor.tsx` | no | no | no | yes | n/a |
| (component) | `src/app/platform/content/ProductContentMirror.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/platform/photo/[fileId]/route.ts` | no | yes | no | ? | RLS |
| (component) | `src/app/projects/FolderGrid.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/projects/[id]/PhotoSection.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/residents/ResidentsTable.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/residents/[id]/ResidentHub.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/residents/[id]/edit/EditResidentForm.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/residents/[id]/visit-popup/actions.tsx` | no | no | no | no | RLS |
| (component) | `src/app/stocktake/StocktakeCards.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/upcoming-visits/ConfirmList.tsx` | no | no | yes | yes | n/a |
| (component) | `src/app/website-updates/WebsiteUpdateInbox.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/BloodTestList.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/FriendCard.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/MedicationLabelThumb.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/MerchPhotoField.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/PhotoGallery.tsx` | no | no | yes | yes | RLS |
| (component) | `src/components/PhotoUploader.tsx` | no | no | no | ? | RLS |
| (component) | `src/components/PhotoViewer.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/ProcedureList.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/PublicPhoto.tsx` | no | no | no | yes | n/a |
| (component) | `src/components/PublicVideo.tsx` | no | no | no | yes | n/a |
| (component) | `src/components/assistant/AssistantAnswers.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/assistant/AssistantCards.tsx` | no | no | yes | yes | n/a |
| (component) | `src/components/assistant/ResidentCandidates.tsx` | no | no | yes | yes | n/a |
| (component) | `src/lib/bills/photos.ts` | no | no | no | no | RLS |
| (component) | `src/lib/bills/upload.ts` | no | yes | no | no | RLS |
| (component) | `src/lib/google/drive.ts` | no | no | no | no | n/a |
| (component) | `src/lib/holding/drain-held.ts` | no | yes | no | ? | yes |
| (component) | `src/lib/holding/held-pending-photo.ts` | no | no | no | ? | n/a |
| (component) | `src/lib/login-identity.ts` | no | no | no | ? | n/a |
| (component) | `src/lib/maintenance/bills.ts` | no | no | no | no | RLS |
| (component) | `src/lib/public-paths.ts` | no | no | no | ? | n/a |
| (component) | `src/lib/site/product-content.ts` | no | no | no | yes | RLS |
| (component) | `src/lib/site/share.ts` | no | no | no | yes | n/a |
| (component) | `src/lib/tags/tag-host-request.ts` | no | no | no | ? | n/a |
| (component) | `src/lib/timeline/medical.ts` | no | no | no | no | RLS |
| (component) | `src/lib/uploads/attach-older.ts` | no | yes | no | no | RLS |
| (component) | `src/lib/uploads/resumable-video.ts` | no | no | no | ? | n/a |
| / | `src/app/page.tsx` | no | yes | yes | yes | RLS |
| /adopt | `src/app/adopt/page.tsx` | no | yes | no | ? | RLS |
| /adopt/[id] | `src/app/adopt/[id]/page.tsx` | no | no | no | yes | RLS |
| /bills | `src/app/bills/page.tsx` | no | yes | no | no | RLS |
| /bills/owed | `src/app/bills/owed/page.tsx` | no | no | no | no | RLS |
| /campaigns/[id] | `src/app/campaigns/[id]/page.tsx` | no | no | no | yes | n/a |
| /clinic-visits/[id] | `src/app/clinic-visits/[id]/page.tsx` | no | yes | yes | yes | RLS |
| /events/[id] | `src/app/events/[id]/page.tsx` | no | no | yes | yes | n/a |
| /friends | `src/app/friends/page.tsx` | no | no | no | yes | n/a |
| /management/expenses | `src/app/management/expenses/page.tsx` | no | yes | yes | no | RLS |
| /management/expenses/deposits | `src/app/management/expenses/deposits/page.tsx` | no | no | no | no | RLS |
| /management/files | `src/app/management/files/page.tsx` | no | yes | yes | yes | RLS |
| /management/tax-pack | `src/app/management/tax-pack/page.tsx` | no | no | yes | no | n/a |
| /medical/diets | `src/app/medical/diets/page.tsx` | no | no | yes | yes | n/a |
| /medical/photos | `src/app/medical/photos/page.tsx` | no | no | yes | yes | n/a |
| /medical/weight | `src/app/medical/weight/page.tsx` | no | yes | yes | yes | RLS |
| /memes/make | `src/app/memes/make/page.tsx` | no | yes | yes | yes | RLS |
| /operations/feeding-list | `src/app/operations/feeding-list/page.tsx` | no | no | yes | yes | n/a |
| /operations/medication-list | `src/app/operations/medication-list/page.tsx` | no | no | yes | yes | n/a |
| /our-work/[id] | `src/app/our-work/[id]/page.tsx` | no | no | yes | yes | n/a |
| /photos/add | `src/app/photos/add/page.tsx` | no | no | no | ? | n/a |
| /prescriptions/new | `src/app/prescriptions/new/page.tsx` | no | yes | no | no | RLS |
| /r/[code] | `src/app/r/[code]/page.tsx` | no | yes | yes | yes | RLS |
| /shop | `src/app/shop/page.tsx` | no | no | no | yes | n/a |
| /shop/merch | `src/app/shop/merch/page.tsx` | no | no | yes | yes | n/a |
| /shop/merch/order/[id] | `src/app/shop/merch/order/[id]/page.tsx` | no | no | yes | no | n/a |
| /upcoming-visits | `src/app/upcoming-visits/page.tsx` | no | no | no | yes | RLS |

## What the list says about the later tasks

- **R1 is the big gap:** one page of 128 uses the check-once note, so every other private photo is checked
  one by one (with `access-batch.ts` grouping them on the Pi).
- About half the files (64) show no size the scan can see; many are components whose caller sizes the box,
  so t-work on R3 should start from the pages, not the components.
- 36 files call `driveImageUrl` with no width and 20 build `/api/photos` links by hand: those are the R4 leads.
