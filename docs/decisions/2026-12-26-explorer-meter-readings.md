# Report explorer: utility readings as the eleventh subject (#xprpt t5)

**Step zero.** No utilities subject in `spec.ts` on main after 0.61.1; gap confirmed. Migration `0642` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0640).

**Approved list** (one row per meter reading, `meter_readings`):
- Activity asked first: `bills.all` (read), 42501 naming it. It is what `meter_readings_select_perm`, `bill_accounts_select_perm` and `premises_select_perm` ask (0551) and what `/bills/utilities` asks. No new card.
- Metrics: `readings` (count) and `units` (`units_used` as billed, else closing minus opening when both are held, else 0), bucketed on `period_end`.
- Dimensions and filters: `property` (premises name), `utility` (the account's bill kind label), `account` (supplier and account reference). Anything else raises 22023.
- Notes, rate and `added_by` are never selected. Drawer rows link to `/bills/utilities`, only for a login that can open bills.

**Found and fixed: the explorer page's own gate.** `/management/explorer` opens for `reports.expenses` or one of an `anyOf` list, which did not include `bills.all`, so a login holding only the Bills card was sent to "no access" (this also hid the earlier Bills-by-supplier subject from such a login). `bills.all` is added to the list in `routes.ts`; the database still asks each subject's own card.

**Lao.** The explorer's subject names are not in the Lao dictionaries (0640 added none either), so none were added.

Proof: `supabase/harness/report_explorer_utilities.sql` (rolled back; proves nothing about anon). Driven proof on dev with a login holding only the `bills` card: subject offered, 128 readings grouped by property, drawer for one property opened with links to Utilities. #xprpt t5 stays open.
