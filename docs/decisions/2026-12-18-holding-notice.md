# The holding notice, count and daily mail (#emhld t4, t9, t10, t15)

2026-12-18. No migration: 0561 already enforces the 7-day limit, the cap and the not-viewable rule (no login has a grant on `held_files`).

- **Banner (t9).** `HoldingBanner` in the root layout, drawn for a signed-in login while `photoStorage().holding` is true (disconnected, holding open: platform settings present and under 7 days). It has no close button. "Disconnected alone" is not the trigger because after day 7 or without platform settings nothing is being held, so the sentence would be false.
- **Who sees a count (t4, t10).** Only an Admin: `held_files_summary()` answers `is_admin()` only, and the 0561 decision rejected widening it. An Admin's banner says "N files held, closes in D days"; everyone else reads the plain message. The read asks no card: Admin sits outside the card system. Widening it to everyone would need a new function (a migration) and is not done.
- **Admin Drive line (t4).** `DriveStatus` adds the waiting count and days left, or "full" / "closed", from the same function.
- **Daily mail (t10).** `POST /api/holding/daily-notice`, called by a Worker stage on the 02:00 UTC tick beside the merch supplier email, sent through the existing status-alert `send()` to `adminEmailsOf()`. Counts and days only. It mails while a shelter has `disconnected_since` set and files waiting.
- **t15.** `held_files` added to `SUPPLIER_SIDE_TABLES` for the `supplier-fk-flag` check.
- **Not driven on dev:** dev lacks the platform Drive settings (#2483), so the banner's trigger cannot be reached there; covered by unit tests of the pure half and typecheck.
