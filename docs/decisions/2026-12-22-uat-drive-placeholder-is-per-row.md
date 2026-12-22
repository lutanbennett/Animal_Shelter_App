# The UAT refresh's Drive placeholder is per row, not one shared constant

**Found on production, 2026-12-22**, by Lutan on the platform console: a UAT refresh **failed at `memes`, 112 of 129 tables copied**.

```
memes: POST .../database/query answered 400: ERROR: 23505: duplicate key value violates unique
constraint "memes_drive_file_id_key"  DETAIL: Key (drive_file_id)=(uat-file-not-copied) already exists.
```

## The cause

`worker/uat-refresh.mjs` blanked every Drive id on the way into UAT: nullable columns to `NULL`, and `driveNotNull` columns to one shared constant, `DRIVE_PLACEHOLDER = "uat-file-not-copied"` (`docs/decisions/2026-12-18-uat-refresh-blank-drive-ids.md`).

That is right for a column that is merely `not null`, and **wrong for one that is also `unique`**: every row of such a table gets the same value, so the second row of the batch violates the constraint.

**Four columns have that shape, found by reading the migrations rather than by waiting for each to break:**

| Table | Constraint | Migration |
|---|---|---|
| `memes` | `drive_file_id text not null unique` | `0223` |
| `reels` | `drive_file_id text not null unique` | `0322` |
| `pending_photos` | `drive_file_id text not null unique` | `0218` |
| `document_uploads` | unique index on `(shelter_id, drive_file_id)` | `0479` |

**Only `memes` had actually broken**, because the other three sit earlier in the copy plan and had already passed — so each holds 0 or 1 row on production today. **They were latent, not safe**, and each would break on its second row.

## Why it was worth stopping for, rather than skipping `memes`

`memes` is entry **113 of 129**, and `bill_lines`, `bill_remittances`, `bill_remittance_bills` and `meter_readings` all come **after** it. While `memes` failed, none of them reached UAT — and the bills rehearsal (`#blimp` t40) is exactly what was waiting for them. *"The memes table isn't touched by the import"* is true of the data and not of the ordering.

**And "Continue the failed refresh" would not have got past it.** `product_admin_continue_uat_refresh()` (`0569`) seeds the new run only with tables recorded **`done`**; `memes` was recorded **`failed`**, so it is not carried over and `nextWork()` reaches it again. The retry restarts that table from its first page, which deletes UAT's copy and re-inserts — so the stale row is cleared, but the duplicate is **inside the batch**, not between runs. It fails identically.

## The change

`drivePlaceholder(entry, row)` returns `` `${DRIVE_PLACEHOLDER}-${rowKey(entry, row)}` ``, and the scrub writes that instead of the bare constant.

**It copies an idiom already in the same file rather than inventing one.** `scrubbedEmail(entry, row)` has always been per row, built from `rowKey` in exactly this way, for exactly this reason.

**Per row for every `driveNotNull` column, not only the four unique ones.** A list of "which columns are unique" is one more thing to keep in step with the migrations, and this repository has just paid twice for lists and comments that drifted (the advisories nightly, the same day). A suffixed id matches no Drive file either, which is the only property the scrub needs — so there is nothing to gain from the narrower rule and a maintenance burden to lose.

**The refusal got STRONGER, not weaker.** `scrubRefusal` used to assert `row[col] === DRIVE_PLACEHOLDER`; it now asserts `row[col] === drivePlaceholder(entry, row)` — the exact value expected **for that row**. A prefix match would have been the weaker option and was not taken.

## How it was proved

- **The regression test fails without the fix.** The write was temporarily reverted to the shared constant and the suite re-run: **2 failures**, the new test reporting *"memes: the two rows must not share a Drive id, or the unique constraint fires"*. Then restored: **22 pass**.
- The new test walks all four tables, asserts the two rows differ, asserts both still start with the placeholder stem and contain no production id, asserts the refusal accepts them — **and that it still rejects a production id smuggled into the same column**, so the guard is shown not to have been loosened.

## What it does NOT do

- **No data migration, and none needed.** A table that failed is deleted and re-inserted whole when its page restarts, so the stale `uat-file-not-copied` row on UAT goes by itself. Rows copied by earlier refreshes keep the old shared value; on the non-unique columns that is harmless, and the three other unique columns hold at most one row each.
- **It does not take effect until the production Worker is deployed.** The UAT refresh runs on production's Worker (`UAT_REFRESH_PROJECT_REF` is in its bindings, read in the `0.59.2` deploy), and that deploy is Lutan's by his instruction of 2026-10-02. **Until then every refresh still stops at `memes`.**
- It does not change what is scrubbed, which tables are copied, or the plan's order.
