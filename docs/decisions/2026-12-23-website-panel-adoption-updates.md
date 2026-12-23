# The website panel on adoption updates (#wpubl t7)

Same shape as events, campaigns, drives, projects and resident edit; no migration.

**The staff screen** is the add/correct page (`/residents/[id]/adoption-updates/[updateId]/edit`, `AdoptionUpdatePage.tsx`),
which held the words bar (`TextApprovalBar`, `text.approve`) and the form's "share publicly" tick (saved by
`saveAdoptionUpdate`, `resident.adoption_news`). `AdoptionUpdateWebsitePanel` replaces the words bar (not drawn beside it).

**Each press asks its own action's activity:** Approve photos is `approvePhotos` (`photos.approve`), the words buttons
`setTextApproval` (`text.approve`). Sharing stays the form's own tick, which the panel only reports (a second way to flip
it would write `share_publicly` outside the form, and the form's save rewrites it). No server action lacked a check, so
none was added. The page's two catalogue entries (`new`, `[updateId]/edit`, one shared file) now pin both activities.

Waiting photos are this update's own (`adoption_update_id`), same filter as the approval queue. Nothing here touches the
adopter side or the anonymous submit form.
