# 2026-12-26: paid-until date per shelter, schema half (#pdunt t1)

Lutan, 2026-12-26: a "paid until" date against each shelter in the CooperJaidee console. It does nothing yet; later it flags a shelter due to pay by emailing the CooperJaidee admins, never the shelter's own admins.

## What was built (0641_shelter_paid_until.sql)

- `public.shelter_paid_until (shelter_id pk, paid_until date, updated_at)`. A blank date is no row.
- `public.product_admin_shelter_paid_until()` returns `(shelter_id, paid_until)`; empty for anyone who is not a product administrator.
- `public.product_admin_set_shelter_paid_until(shelter, date)`: product administrator at aal2 (the gate of 0451/0589), a null date clears.

## Why a table of its own and not a column on `shelters`

Brief asked to establish whether a shelter login can read `trial_ends_at`. It can: `shelters` is readable by a shelter's own login for its own row, and a column added there inherits that. The brief's second option is therefore used: the date lives in a table no login holds a policy on (RLS on, no policy for anon or authenticated, all table grants revoked, `service_role` only, plus the usual `definer_all` policy for the `rls_definer` owner). Only the two definer functions reach it.

## Why a function of its own and not a widened `product_admin_shelters()`

The brief expected `product_admin_shelters()` to return the date. It is not widened: 0589 and 0588 already chose separate functions because that one has been restated a dozen times and each restatement silently undoes the later ones. The console (#pdunt t2) calls the new reader and joins by `shelter_id`.

## Security

Admin-outside-the-card-system is untouched; the product administrator is the list of people of 0411. No card invented. Registry records the two functions and the `definer_all` policy as named product-admin records, not debt. Nothing reads the date to grant or deny.

## Proof

`supabase/harness/0641_shelter_paid_until.sql` on dev (claims set): set, change, clear by a product admin at aal2; aal1 refused (42501); non-product-admin setter refused (42501), reader returns 0 rows, table denied (42501).

Left for the next batch: the console field and the later email (`worker/trial-notice.mjs` pattern).
