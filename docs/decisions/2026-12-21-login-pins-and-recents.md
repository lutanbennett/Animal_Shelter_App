# 2026-12-21: login_pins and login_recent_visits (#ainav t1, migration 0598)

Schema half only. Nothing reads these tables yet (t2 draws pins, t3 the recent list, both on Admin's home page).

- **Keyed on the login** (`auth.users`), not on a role and not on Admin, per the t1 detail and Lutan's answer of 2026-12-11.
- **Pins store a card key**, never a path, so a pin cannot rot when a page moves. Capped at 40 per login; the 41st insert is refused (`login_pins_full`) rather than silently dropping an older favourite.
- **Recent visits store a route and a time**, one row per path (a revisit refreshes `visited_at`). **Cap 20 per login**, pruned oldest-first by trigger: the home page will show about five distinct routes, 20 leaves room for filtering to registry pages, and a bounded table cannot grow with use.
- **Access:** own rows only (`user_id = auth.uid()`) and only while the login is Admin (`is_admin()`, outside the card system by Lutan's ruling), so `check-hard-coded-security.mjs` stays clean. Offering this to a card later is a policy change in a new migration, not a table rebuild. Per-shelter restrictive policies follow 0392; anon has no grant.
- **Proof:** `supabase/harness/login_pins_and_recents.sql` (begin..rollback; claims set): own-rows, cap prune, revisit refresh, non-Admin refused, other shelter sees nothing, anon refused.
