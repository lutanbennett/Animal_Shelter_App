# Add a file: visit dates as dates, and each failed filing says what failed (#updct t7), 2026-12-31

- **Visit list.** `listVisitsForReport` labels each visit with `formatDate` in the reader's language (Thai in the Buddhist era), on the shelter's calendar, like the blood test form's list. No time of day: two visits on one day with the same reason read alike.
- **Failed filing.** The attach step's failure now names what failed: a bill and a photo each say they were not saved; a clinic report keeps "was not filed on the visit", which is true of it.
- **Blood test form.** Its fallback was also wrong (there is no visit): it now says the test was saved, the file was not attached, and to attach it from the resident's Blood tests tab. The server's reason is now appended to it rather than replacing it.

## Found, not fixed

- `BloodTestForm` still offers Save after this failure, so a second press records a second test.
- `src/lib/uploads/attach-older.ts`: if the Drive move throws after the `bills_inbox` insert, the empty card stays in the inbox, so trying again makes a second card.
