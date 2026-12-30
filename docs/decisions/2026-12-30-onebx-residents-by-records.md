# Residents found by their records (#onebx t8), 2026-12-30

- **Same sentence reader, no AI.** New words in `src/lib/residents/sentence-words.ts`; filters in `record-filters.ts`; six address parameters (`vax`, `blood`, `meds`, `kg`, `weighed`, `visit`), so the tags, paging, sorting and download all follow, and t9 can narrow them one at a time.
- **Vaccinations are not read from `vaccination_due`.** The view reads `immunization_types`, which only `reference.types` opens (0155), so other card holders get no rows; `vaccine-due.ts` applies its rules to `picker_immunization_types`. The Health schedule page still has that fault.
- **Each filter is read only with its record's card** (the `SECTION_READS` activity the resident's own page asks). Otherwise it is left off and said. This matters: without the check, row security returns no rows and "never vaccinated" would match every animal. The check is in the list's resolver, so a typed address and the download obey it too.
- **"Vaccinations page" is Management → Health schedule.** "Need" or "due" = its overdue rows, its new arrivals and what falls due in its default 30 days. "Overdue" = overdue only (new arrivals included).
- **Never** ("never had a rabies shot") = no dose recorded at all, including a vaccine that is not mandatory.
- **Medication** = a prescription running today. **Weight** limits use the latest weighing. **Visits** leave out cancelled and future ones.
- **Combining** is "and": each filter narrows the list. A second medication or vaccine type is listed as not understood.
- **Not read:** species, age, sex, size, "underweight", "lost weight", "this month's due list", a clinic's or doctor's name.
- Above 200 matches the query leaves out the others instead of naming the matches, to keep the address short.
