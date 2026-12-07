# Settings shows the calendar's stored name (#calid)

**Built:** `0500` adds `shelter_calendar_credentials.calendar_name` and returns it from `shelter_calendar_status()`. A working connection shows the name, or the id when none is stored. A broken one still shows the id.

**Where the name comes from:** the `summary` in Google's `events.list` answer, which the connect checks already read. It is the calendar's current title, so a calendar renamed in Google shows its new name.

**Connections that already existed.** Leaving them until a reconnect was rejected: since 0.54.2 a healthy connection showed no id, so falling back to the id would have brought the long code back until someone reconnected, and a reconnect with a different Google account makes a new calendar. A one-off backfill script would have needed to decrypt each shelter's token. Instead the 15-minute calendar poll, which already reads the same answer, stores the name when it differs. No extra call to Google, and Settings still never calls Google. An existing connection shows its id only from the deploy until the next poll.

**Not covered:** a shelter on the environment's calendar has no connection row, so Settings draws nothing for it, as before.

**Production order:** apply `0500` before the deploy; the code reads and writes the column.
