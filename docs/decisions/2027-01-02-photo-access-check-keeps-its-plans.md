# The photo access check keeps its query plans (#phstd t3, 0693)

**What was asked:** make the check on who may see a photo short, "look up the photo's own record first, and search the
public website lists only when that does not answer", with old and new answers compared for every file.

**What the measurement showed instead (dev, 2027-01-02):** one call of `public_drive_files()` for 100 files spent
**about 55 ms planning** its 22-view union and **about 10 ms running** it. A `LANGUAGE sql` function with a `SET` clause
is never inlined and its plan is never kept, so every ask re-planned every public view, and `can_see_drive_files()` its
16 tables, from nothing. That fits production's "about 150 ms whether 1 or 100 files": the cost was fixed, not per file.

**What 0693 does:** the two bodies are copied arm for arm from 0674 and 0662 into `plpgsql` (`return query`), whose
static plans are kept for the connection, with `plan_cache_mode = force_generic_plan` so any list length reuses one plan.
`drive_file_access()`, `drive_file_access_many()` and the single-file wrappers are unchanged, so public is still asked
first and still wins: the cache header cannot change.

**Why not the record-first order the task worded:** the caller often cannot see the photo's own row (signed out, or a
login with few cards), and 'public' must still be answered for a photo that is also internal, or it loses its shared
cache. So the public lists must still be asked for every signed-out file and every file a login sees; only a `security
definer` lookup that ignores the caller could skip them, and that is hard-coded security. The plan cache gives the
saving with no change in who decides.

**Proof:** `supabase/harness/0693_drive_access_plan_cache_harness.sql` puts the 0674/0662 definitions back as `zz_old_*`
and compares old and new answers for every drive file id on dev (345) as anon with the shelter header, anon with none, a
login holding one card, and Admin: 0 differences. `supabase/harness/0693_drive_access_timing.sql` times them.

**Timings on dev, means of five calls after the first (ms), two runs agreed within 3 ms; local CPU load 57%, the
database is remote:**

| caller | files | old | new |
|---|---|---|---|
| anon | 1 | 31-39 | 10-11 |
| anon | 20 | 30-32 | 11 |
| anon | 100 | 31-47 | 12-15 |
| Admin | 1 | 46-47 | 24 |
| Admin | 20 | 60 | 39 |
| Admin | 100 | 99 | 78-85 |

**What is left:** a signed-in caller's remaining cost is running, not planning: the row policies on the 16 internal
tables and the public views. That is a different change and was not started. The production reading is the
planner's, after a release.
