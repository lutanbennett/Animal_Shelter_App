# A visit's invoice pages are readable by whoever can open the visit (#bphfl t7)

Lutan, 2026-12-15, asked with two options in the planner's chat, chose **(a) "Pages, not figures"**: a login that can open the vet visit can open the invoice pages of bills naming that visit, and sees none of the bill's figures and no other bill.

## Shape
- The activity is the one the visit page asks: `medical.visits` at read (`requirePermission` on `src/app/clinic-visits/[id]/page.tsx`).
- `0540`: `attachments_select_perm` (0529's text) gains a `'bill'` arm: `bill_owner_can` as before, **or** a `purpose='bill'` row whose bill `bill_names_openable_visit()` accepts (a card check through `has_permission()`, a non-voided bill in the caller's shelter with a line naming a visit in that shelter). `bills` and `bill_lines` policies are untouched, so no figure becomes readable. The file fetch (`can_see_drive_file`, security invoker) reads `attachments` under this policy, so it follows with no change.
- `0541`: `visit_bill_ids(visit)` returns bill ids only, under the same gate, because the page could not list the bills (`bill_lines` is `bills.all`'s). It was a second file because 0540 was already applied to dev.
- `loadVisitBillPhotos` calls it; the page no longer gates the call on `bills.all`. Voided bills stay left out.
- No role named; Admin is unchanged (the `has_permission()` short-circuit).

## Proof
`supabase/harness/visit_invoice_pages.sql` (claims set, role authenticated): a visit-only login reads the pages of the bill naming its visit; cannot read another bill's file, `bills` or `bill_lines`; reads nothing with the card removed; reads nothing once the bill is voided. Driven: `dev-signin.mjs --cards view_medical` opens a visit with an invoice and the image shows.

## Found, not fixed
- The visit page's **Cost** figure comes from `withVisitCosts` and was already shown to anyone who opens a visit; not changed here.
- #bphfl t4 remainder (retire the visit's own bill-purpose copies) is left: a visit-owned copy may sit on a visit no bill names, where the bill's pages show nothing. The block is lifted; the task now says what to check first.
