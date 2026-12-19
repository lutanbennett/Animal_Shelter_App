# Merch product and shop link photos are required (nodoc t43, t3)

**Lutan, 2026-12-19:** a product with no picture does not sell, so the photo is REQUIRED (he overruled the recommendation of optional).

## What it does
- **New merch product:** `saveProduct` refuses with no photo (`err=photoRequired`) and the form's photo box is `required`, so the browser keeps everything typed. The server check is the rule; the form is the courtesy.
- **New shop link (not a Shelter Friend):** the photo now goes in the add form and is stored BEFORE the row is written (`saveShopLink`), so there is no saved-link-without-photo step any more. If the row insert fails the uploaded file is trashed. A Friend is never asked for a photo: its picture is its logo.
- **Turning one ON** (`setProductState` show, `setShopLinkShown` true) with no photo is refused. Hiding/archiving never is.
- **Removing the last photo** from a product or link that is shown is refused (`removeShopPhoto`; `saveProduct` for a shown product). Settled here: it follows the same rule as adding. A hidden one may lose its photo.
- **t3:** with photo storage unusable (never connected or disconnected, one flag: `usePhotoStorage().usable`) the form for a NEW product or shop is a disabled `<fieldset>` carrying `PhotoStorageNotice`, not a validation error. Editing an existing product that already has a photo is not disabled.

## Existing rows with no photo (deliverable 3, the planner's RECOMMENDATION, not Lutan's answer)
They are not hidden or broken: an old one with no photo stays as it is and can still be edited for price/stock or switched off, with a plain note asking for a photo. Only a NEW one, or switching one ON, needs the photo.

Counted on dev, 2026-12-19: merch_products 4 rows, 2 with no photo (1 of them shown); shop_links 0 rows.
Production, counts only, read-only, for the planner to run:
```sql
select 'merch_products' t, count(*) total, count(*) filter (where photo_drive_file_id is null) no_photo, count(*) filter (where photo_drive_file_id is null and shown) no_photo_shown from merch_products
union all
select 'shop_links', count(*), count(*) filter (where photo_drive_file_id is null and friend_id is null), count(*) filter (where photo_drive_file_id is null and friend_id is null and shown) from shop_links;
```
A shown product with no photo on production keeps selling as it did; `shown` is not forced off. If Lutan wants those hidden, that is a separate decision.

## Found, not fixed
- A server-side refusal on the merch form redirects, so typed text is lost on that path; the browser `required` prevents reaching it in normal use.
- The server does not itself check storage state for a new product: without storage a photo id cannot normally be produced, and the form is disabled.
- No migration. A database constraint was not needed.
