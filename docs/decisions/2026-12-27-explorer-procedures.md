# Report explorer: Procedures is the thirteenth subject (#xprpt t5)

- **Picked** from clinic records, after finding the Bills epic's tables covered (expenses, suppliers, utilities, repayments; bill lines by account skipped in #2847). Also looked at weights and diets: weights are a measurement series rather than something counted, and diets are a current assignment.
- **Card:** `medical.procedures` at read, what the resident's Procedures tab asks. Added to the page's `anyOf`.
- **Shape:** count only, by date. Groupings: procedure type, species, at a clinic visit or not. No doctor: that is read from the visit, so a login without the visits card would see "(none)" for everything.
- **Not shown:** notes, attachments, who recorded it. The drill label is the animal's name and the procedure type, as for the other clinical subjects.
- **Also fixed:** the "you cannot open this saved view" message had no name for `bills.reimburse` (0644); added to both dictionaries.
