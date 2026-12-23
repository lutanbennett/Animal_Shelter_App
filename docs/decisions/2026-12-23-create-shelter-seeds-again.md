# Creating a shelter seeds its defaults again (#shrgr)

`0419` put `perform seed_shelter_defaults(v_id)` into `product_admin_create_shelter`. `0421` rebuilt the function from `0414`'s body and dropped it; `0437` and `0502` carried the loss forward, so a new shelter arrived empty until someone pressed Seed defaults. The `0416` decision (`2026-11-19-seed-a-new-shelter.md`) says creation seeds.

`0617` is `0502`'s body verbatim plus the one call, placed after the host is minted. Checks (product admin, aal2) are unchanged, the function owner is restated. `seed_shelter_defaults` is idempotent (`on conflict do nothing`) and scopes its own request header, so the trial paths (`0453`, `0469`, `0472`) that seed after creating are unaffected.

Harnesses: `seed_new_shelter` and `product_admin_setup_state` come off `STALE.json` and pass. `product_admin_setup_state` step 6 asserted that NO shelter on the database lacked `site_content`; that counts data older than the fix, so it now reports the count with a notice instead of failing. Creation seeding is what `seed_new_shelter` proves.

**Existing empty shelters were NOT seeded** (they may be in use for testing). Dev and test share one database: 15 shelters lack `site_content`. Recommendation: leave them; whoever uses one presses Seed defaults, or the planner can approve a one-off seed of the named shelters.

Found, not fixed: the same rebuild-from-an-older-body fault as `0605` (`#hrsix`).
