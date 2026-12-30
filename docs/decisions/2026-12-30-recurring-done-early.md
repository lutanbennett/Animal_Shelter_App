# A recurring job can be marked done before its date (#rjerl)

Asked for by Lutan in pgchk-t9. Migration 0670 removes `recurring_job.done_before_its_day` from `record_recurring_job()`; who may record is unchanged.

- The database accepts any future date the rule falls on, the same as Skip already did.
- My tasks offers **Done early** on a job's next date only, so a week of a daily job cannot be ticked off in one go. This limit is the screen's, not the database's.
- The record keeps `occurs_on` as the rule's date and `done_at` as the day it was really done. The date leaves My tasks and Coming up at once, shows in that day's Done today strip with Undo, and nothing is shown for it when its day comes. Later dates are unaffected (the rule, not the completion, sets them).
