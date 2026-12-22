# shelter_time_zone() re-owned to rls_definer (0599)

0597 made `shelter_time_zone()` SECURITY DEFINER but left it owned by `postgres`: the only flag on the strict tenancy lint (rule 2), red nightly since 2026-12-21. Not a leak (no arguments, one column for the caller's own shelter): a power reduction.

**Chosen: re-own to `rls_definer`, not allow-list by name.** `rls_definer` holds `definer_all` on `shelters` (0382), so it still reads `shelters.time_zone`, and the house pattern (0589, 0590) does the same. An allow-list would keep a superuser-owned definer function.

**Proof (dev):** `supabase/harness/0599_shelter_time_zone_owner.sql` sets one shelter to `Europe/London` (not the Bangkok fallback, so it can fail) and reads it as `authenticated` and `anon` with the shelter header. Before 0599: pass, owner=postgres. After: pass, owner=rls_definer. Strict lint on dev: `0 flagged, 44 allowed by name, 0 stale`.

Production and UAT get 0599 at the next release.
