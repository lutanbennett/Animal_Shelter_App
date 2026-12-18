# Veterinary care per animal (#orgcl t6) and the human-file release step (t10)

2026-12-18. No migration.

- **Page `/bills/vet-costs`, CSV at `/bills/vet-costs/export`.** Beside Bills, read only. Page, route and the database all ask `bills.all`
  (the `bill_lines` select policy, 0526), so a login without it is refused and the Bills page offers no link. No new SQL: the report
  reads `bill_lines` through row security plus the two existing pickers (`bill_animal_picker`, `bill_visit_picker`, both `bills.all`).
- **THE RULE (vet care, not medicine):** a bill line counts when it names an animal AND a clinic visit (`clinic_visit_id`, which a
  vet-appointment line carries and 0526 ties to the same animal). Medicine is bulk stock and carries no animal or visit, so it can never
  count. A vet line naming an animal but no visit is NOT counted, as 0533 already says; the cost is that one such line is invisible
  here until someone picks its visit. Voided bills and unpriced lines are out.
- **Dates** are the day printed on the bill. A bill dated only to a month or year has no day, so it is counted and shown as "not
  counted here" rather than guessed into a range.
- **Labelled** "Veterinary care per animal", with a subtitle saying it is not what the animal cost the shelter.
- **Found, not fixed:** pickers hide archived and cancelled visits, so a line on one would show an empty clinic in the CSV.
  t10: a paragraph in `docs/release-procedure.md` section 5 naming the general shape, with 0564's pairing file as the example.
