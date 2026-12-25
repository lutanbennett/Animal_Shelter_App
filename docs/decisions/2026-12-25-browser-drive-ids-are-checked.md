# A Drive file id that comes from the browser is checked against where the file lives (CR-03, CR-50, CR-54)

Code review findings #crshd t2, t19, t20.

- **Upload centre (CR-03).** `registerStagedUpload()` now accepts the id only if it is well formed, not a folder, and sits inside
  `Uploads/<yyyy-mm>` (depth 1 under the Uploads folder), which is where `/api/uploads/stage` writes. Helper:
  `src/lib/google/file-in-folder.ts` (`fileIsInFolder`). Any Drive error is a refusal.
- **Shop photo (CR-50).** `saveProduct` accepts a photo id only if it is a picture inside the shop's `Merch` folder, or is the
  picture the product already has (so an old product can still be edited).
- **Website drafts (CR-54).** Migration 0637: `website_draft_allowed_keys(target)` lists the columns a draft may set (what the
  form sends); `propose_website_draft` refuses any other key (`website.draft_key_not_allowed`, 22023) and `approve_website_draft`
  refuses it too, so a draft stored earlier with an extra key is not applied. Harness: `supabase/harness/0637_..._harness.sql`.
  Also fixed there: `propose_website_draft` conflicted on `(target, row_key)` after 0389 made the key
  `(shelter_id, target, row_key)`, so every proposal failed with 42P10 on dev.
- **Not done (named so it is not lost):** `/api/reels/finish` and the adopter video finish still check only declared size and type
  of the id the browser names; the video upload's folder is not recorded server-side, so there is no parent to compare. `labels`
  is still replaced whole rather than merged key by key (CR-46). The approval screen still shows raw key names. For the planner to file.
