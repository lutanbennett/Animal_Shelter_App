# 2026-12-03 — The front door: one Sign in button, then Console and My shelters independently (#sgnwf steps 1-3)

**Decided by Lutan, 2026-12-02** (the item's own words): sign in once, then buttons for the console (if the login can reach it) and My shelters.

- **Signed out:** the platform header shows one `Sign in` link to `/login`. The three destination-specific links (`signInShelter`, `signInChooser`, `signInAdmin`) are gone from the header; the server already knows the answer after sign-in.
- **Why `frontDoorAccess()` answers both questions:** `frontDoorLanding()` returned on the first match, so a login that is a product administrator AND holds a role at a shelter never saw My shelters. `frontDoorAccess()` asks `is_product_admin` and `my_shelters()` independently; the header and `PublicHeader` draw each button from its own answer. `frontDoorLanding()` is now a thin wrapper with the same result as before, so sign-in routing is unchanged.
- **Why it is a safe widening:** both buttons are links. `/platform` and `/platform/shelters` re-ask the database on arrival, so the header's answer is never the authority. No card, no role name and no hard-coded rule is read: the two RPCs are the whole gate. Each button asks what its destination asks (console: `is_product_admin`, the check `/platform` makes; My shelters: `my_shelters()`, the list the chooser renders).
- **Step 3** (the shelter list) was already built and is untouched.
- **Step 4 is deliberately untouched:** the chooser still links to the shelter's own host and the person signs in again. Lutan chose a one-time handoff token (not a `.cooperjaidee.org` cookie, not paths on one host); it needs a migration, so it is the next batch's schema PR then the route.
- **Unused strings:** `signInShelter` and `signInAdmin` stay in the dictionaries (harmless); `signIn` was added.
