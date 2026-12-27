# Report explorer: Weighings is the fifteenth subject (#xprpt t5)

- **Picked** from clinic records. The Bills and expenses tables are already covered (expenses, suppliers, utilities, repayments). Also looked at: bills by who paid (another cut of bills already counted by Bills by supplier and Owed), diets (a current assignment, not dated events), maintenance jobs (neither bills nor clinic records).
- **Card:** `medical.weight` at read, what `weight_select_perm` asks. Added to the page's `anyOf`. A doctor login still sees only its own patients (row security; the function is security invoker).
- **Shape:** one measure, weighings counted. No average or total weight: the explorer adds values up, and a sum of kilograms means nothing. Groupings: species, sex, size. Archived records are left out.
- **Not shown:** notes, who recorded it.
- **Card-only logins:** a login holding only the Record weight card cannot read residents, so it sees each weighing but species, sex and size show as "unknown" and no names. View medical and Manage medical logins see them. That is the existing row security, not changed here.
