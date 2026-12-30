# #onelk t3: Animal reports join What is waiting

- **"Waiting" means status New.** In progress means somebody has picked it up, so it is not counted. The queue's link opens
  the list filtered to New; the All button on that page shows the rest.
- **The part opens on `animal_report.manage` at read**, the activity the page itself asks. `hub.waiting` alone sees the number and a padlock.
- **The tile goes the same way as t2** (`replacedBy: "/review"`): layout only, the page guard is unchanged.
- **Release order:** migration 0671 goes to production before or with the code. Without it that one tile says it could not count.
- **Found, not fixed:** the manual topic "Handling animal reports from the public" says the public page has no photo upload; 0377 added one.
