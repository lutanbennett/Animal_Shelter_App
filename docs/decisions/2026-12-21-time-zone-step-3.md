# 2026-12-21: shelter_time_zone() reads the shelter's setting (#regst t7, migration 0597)

- `shelter_time_zone()` is now STABLE and returns `shelters.time_zone` for `current_shelter_id()`. Security definer, `search_path = public`, so a signed-out visitor on a shelter's site gets that shelter's zone without any read on `shelters`.
- **The fallback `Asia/Bangkok` applies only when there is no shelter to read**: no shelter header, a script or trusted caller, or a missing row. Every existing shelter is already Asia/Bangkok (0589), so nothing changes for Thailand.
- Checked on dev: no index expression, generated column or IMMUTABLE function calls the helpers (`pg_indexes` and `pg_proc` queried; the only hit is `bills_shelter_date_idx`, plain columns). `shelter_today()`/`shelter_date()` were already STABLE.
- **The console zone stays read-only.** Report section A item 4 and K: the zone must not be editable until Lutan chooses how moment-kind records (deaths, `placement_history.start_date`) are handled: lock once records exist, or freeze into a date column. That choice is his and was not asked here.
- Proof: `supabase/harness/shelter_time_zone.sql` (Thai shelter unchanged, no-shelter fallback, New York 20 Dec and Sydney 21 Dec for the report's section I P3 instant).
- Later streams: `#regst` t8 (app and jobs read it), t9 (scripts).
