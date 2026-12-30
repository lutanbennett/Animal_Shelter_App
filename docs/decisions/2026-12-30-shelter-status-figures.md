# Figures on the Shelter status page (#dhlth t8)

`public.product_admin_shelter_figures()` (0672), product administrators only, counts only. The header of the migration is the definition of each figure.

- A function of its own, not a widening of the existing product-admin reads.
- Overdue vaccinations and blood tests repeat the rule of `public.vaccination_due` and `public.blood_test_next_due`: those views are
  `security_invoker` and read the caller's own shelter, so a cross-shelter count cannot go through them. A change to either view's rule
  has to be made here too.
- "People using the app" is the logins that added, changed or removed an audited record that week (`audit_log`). Nothing records
  sign-ins or page views per week, so somebody who only reads is not counted, and the page says so.
- "Records added" counts audit-log inserts made by a signed-in login.
- **Adoption enquiries cannot be counted**: none is stored. The public animal page offers phone, LINE and email.
