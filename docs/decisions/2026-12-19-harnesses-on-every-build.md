# 2026-12-19: SQL harnesses run on every build (#wrtst t3)

**Where they run: CI only.** `scripts/run-harnesses.mjs` runs every file in `supabase/harness/` against the test database through the Management API (the transport `run-harness.mjs` and `apply-migrations.mjs` use), each in its own `begin ... rollback`. CI only, because `gates.mjs` is the free, offline gate and these need a database and an access token; run it by hand any time with `node scripts/run-harnesses.mjs [--only <text>]`.

**Secret.** The job needs `TEST_SUPABASE_ACCESS_TOKEN` (new, only Lutan can add it; task #wrtst t5) plus the existing `TEST_SUPABASE_URL`. Without them the job warns and passes having checked nothing, as `public-views` does.

**What counts as a pass.** A harness ends by raising an exception; the message must contain `HARNESS OK`, `HARNESS PASS(ED)`, `ALL PASS` or `PASS 0nnn`. Anything else fails.

**Triage, measured 2026-12-19 against the test database: 50 of 97 pass; 47 are on `supabase/harness/STALE.json`, a reason each:** 22 stale (written before `shelter_id` was NOT NULL, or naming tables since renamed such as `general_bills`), 11 report-only (they raise their readings and assert nothing), and **14 UNDIAGNOSED** (may be stale or a real fault; three touch the money path: 0520, 0523, 0526). The stale reasons are by error category, not individually read. The 14 are task #wrtst t6. Nothing was fixed in schema.

**Scoping honesty.** Six harnesses that mention shelter scoping but set no `role=anon` claims now say in a first-line comment that they prove nothing about anon.
