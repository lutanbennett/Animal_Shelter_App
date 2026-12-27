# Report explorer: Hospital stays is the fourteenth subject (#xprpt t5)

- **Picked** from clinic records. The Bills and expenses tables are already covered (expenses, suppliers, utilities, repayments; bill lines by account skipped in #2847). Also looked at weights (a measurement series, not a count), diets (a current assignment) and maintenance jobs (neither bills nor clinic records). The placements subject counts Adopt and Foster only, so hospital stays were nowhere.
- **Card:** `resident.record` at read, what `placement_history_select_perm` asks. The page's `anyOf` already lists it.
- **Shape:** two measures: stays (by the day sent) and days in hospital (at least 1 per stay; an open stay counted to today). Days go to the month the stay started, not spread over the months it covers. Groupings: species, sex, still in hospital or left.
- **Not shown:** notes, who recorded it.
