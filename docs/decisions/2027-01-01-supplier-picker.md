# The supplier picker (#spfav t2-t4)

Screens for `docs/decisions/2027-01-01-supplier-favourite-and-delete.md`. One component, `src/components/SupplierPicker.tsx`, used by
Add a file, the bill form, both delivery forms, the bills list filter and the merchandise catalogue. Use it for any new supplier field.

- **The picker reads its own grouping** (`picker-actions.ts`) when opened, so a form passes only the suppliers it already offered.
  Which suppliers a field offers (archived or not) is unchanged.
- **"Type" is the kinds of bill** a supplier has declared. A login that cannot read `bill_kinds` sees everyone under Other.
- **The list opens in the page flow**, not as a floating menu, so no scrolling box can clip it.
- **The star is gated by a `canStar` prop that defaults to false**; each page asks `suppliers.directory` at edit.
- **Vet clinic drop-downs are not converted** (vet visits, triage, calendar confirm, the doctor link). They are clinic fields with a
  short list; whether favourites should lead them too is open.
