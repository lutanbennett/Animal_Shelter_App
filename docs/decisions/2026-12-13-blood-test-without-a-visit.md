# A blood test from a lab report may have no clinic visit (#bwvis)

Lutan, 2026-12-10: "not all blood tests are tied to a visit, some are done in the field at the shelter". The loader
manufactured a visit, with a clock time nobody saw, whenever none was recorded.

- **The plan leaves `visit` out** (`null` is accepted too). No `"none"` string: `{}` and anything else half-made
  is still refused, so a mistake is not silently read as "no visit". Tests are saved with `clinic_visit_id` null and
  the report is attached and dated as before. No migration: the column is already nullable, and the only triggers on
  `blood_tests` are the deceased lock and audit.
- **The script does not refuse an omitted visit when one exists on those days.** The skill says to use it. The dry
  run lists such visits under `visit.visitsOnThoseDays`.
- **`{ create }` still works** for a person who asks for the appointment to be recorded. The skill no longer plans
  one, or asks for a clinic or time.
- **With no visit, the lab's clinic is dropped from `read_fields`.** Nothing is saved to compare it with, and
  `lab_report_read_changes` would count it as a correction every time. The letterhead stays in `read_text`.
- The skill's lessons file (outside the repo) had its own "New visits" line, which overrides the skill; it was
  replaced on 2026-12-13.
