# The calendar id shows on Settings only when the connection is broken (#calid)

**Asked by Lutan, 2026-12-05:** "can we remove the Calendar:215039.... from the page, it looks messy".

**Built:** option (c). A healthy connection shows the status line and the account email, no id. A broken one still shows the id beside the last error, to quote when asking for help.

**Not built: showing the calendar's name (option a).** There is nowhere to store it. `shelter_calendar_credentials` (0409) has no name column and no free-form settings column, and `shelter_calendar_status()` (0410) returns a fixed list, so it needs a migration. This batch's one migration slot belonged to another stream.

**Follow-up:** add `calendar_name text`; fill it in the calendar branch of `completeConnect` (`src/lib/google/shelter-google-connect.ts`), from the `summary` Google returns for the calendar (made or reused), and in `scripts/lib/connect-shelter-calendar.mjs`; add it to the function's return; show the name, falling back to the id when none was stored. Settings still never calls Google.

**Rejected:** deriving the name from the shelter's name with `calendarNameFor`. It would be a guess: the calendar can be renamed in Google, and a script-connected calendar was not named by the app.
