# The website panel on projects and resident edit (#wpubl t5, t6)

Same shape as events (#2667), campaigns and drives (#2676); no migration.

**Projects (`/projects/[id]`, below the category level).** `ProjectWebsitePanel` replaces the words bar and the
view-mode "Show on the website" tick (the panel replaces the old control; it is not drawn beside it, which is the
campaigns leftover). Each press asks its own action's activity: Approve photos is `approveProjectPhotos`
(`photos.approve`), the words buttons `setTextApproval` (`text.approve`), Show/Take off `setProjectFolderPublic`
(`projects.publish`). That last action had no check of its own (the database refused); it now asks `projects.publish`
so button and action agree. The edit form's own tick stays: the form writes `is_public` on every save, so removing the
tick would switch the project off. Categories keep the old words bar (never public).

**Residents (`/residents/[id]/edit`).** The resident's existing public controls are: the Ready for adoption tick in the
form (sets `ready_for_adoption` and `is_public_visible` together), photo approval (`/photos/approve` queue and the
gallery) and the words bar. The panel reports the listing but offers no press for it, so there is no second way to do
it; it offers photo approval (`approvePhotos`, `photos.approve`) and words (`text.approve`), and replaces the words bar.

Waiting photos use the same filter as the approval queue (`approved_at` and `private_only_at` null).
