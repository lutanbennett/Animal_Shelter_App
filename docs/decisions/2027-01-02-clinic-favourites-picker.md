# Favourite clinics first, the star on Clinics, one Vet visits card (#clfav, #vvdup)

**Date:** 2027-01-02. Stream `clfav-picker`, plan 43 batch 1.

## What was decided

1. **Every clinic field uses `SupplierPicker`, with a new `flat` mode.** The four plain `<select>`s (booking a
   visit, editing one, sorting a medical email, confirming a calendar visit) now show the shelter's favourite
   clinics first with Show more for the rest. `flat` drops the type headings: every clinic is a vet, so grouping
   by type would show one heading over every row.
2. **Two more picker props, both generic rather than clinic-shaped:**
   - `alwaysShow` keeps ids in the short list beside the favourites. The calendar confirmation uses it for the
     clinics the event's title suggested, so a suggestion is never hidden behind Show more.
   - `required` renders a visually hidden, focusable-by-validation text input instead of the hidden one, because
     the browser never validates a `type="hidden"` or `readOnly` input. Triage and calendar confirmation had
     `required` on their `<select>`; without this they would have posted an empty clinic. Proven in headless Chrome:
     the input is `:invalid` before a pick and valid after.
3. **Favourites are read by the picker itself, as the signed-in login** (`loadSupplierPickerData`, unchanged), not
   passed from each page. A login holding only `book_clinic_visits` sees the favourite (proven); the calendar list
   is loaded with the service role, and the favourites are still read as the person, so no service-role read widened.
4. **The star on Clinics asks what the action asks**: `suppliers.directory` at edit (`setSupplierFavourite`), not
   `clinics.list`, which opens the page. Proven: a login holding exactly `contacts` (clinics.list edit) sees no
   star; `contacts` + `suppliers` sees all nine.
5. **/appointments keeps its route and redirect, and leaves the route registry.** Dropping only its `hub` failed
   `subject-menu.test.mjs` ("every registered page is placed"), and the other redirect-only pages
   (`/admin/role-draft`, `/management/medication-list`) are not registered either, so it follows them: the page
   still guards itself with `requirePermission("medical.visits", "read")` and redirects (proven for Admin and for a
   login holding only `view_medical`). The sidebar flag `canAppointments` now asks `opens("/upcoming-visits")`.
   Vet visits moves to the front of the medical order (`at: 0`). The sidebar line for a login with no tasks now says Vet visits; the assistant's words for
   "appointments" (English and Thai) moved to `/upcoming-visits`; `hubs.notes["/appointments"]` was read only by
   the hub and is gone from the English, Thai and Lao dictionaries. The manual chapter is renamed Vet visits.

## Other clinic fields looked at (`is_vet` queries), not converted

- `src/app/clinics/page.tsx`, `src/app/clinics/[id]/page.tsx`, `management/clinics/[id]/doctors`: lists and pages,
  not pickers.
- `src/lib/bills/form-options.ts`: the bill's supplier field, which already uses `SupplierPicker`.
- `src/lib/assistant/data.ts`, `src/lib/clinics/calendar-import.ts` (beyond ConfirmList): data, no field.

## Redirect-only pages checked for a second card

`/admin/role-draft` and `/management/medication-list` have no hub entry. `/suppliers` does carry
`hub: { hub: "money", at: 2 }` beside `/management/suppliers` (`at: 3`), but the money hub draws only one
Suppliers card (headless Chrome as Admin: one link to `/management/suppliers`, none to `/suppliers`), so no
duplicate is shown. Left as it is.
