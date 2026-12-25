# Report explorer: bills by supplier as the ninth subject (#xprpt t5)

The planner chose "suppliers"; Lutan did not name one. **Chosen reading: bills by supplier**, because the suppliers table itself holds no dated measure. Its read policy (0564/0601) is an OR of eight cards, so the data worth charting, the bills, is gated by `bills_select_perm` (0526), which asks `bills.all` (read). That is the activity asked first (42501 naming it). No new card.

Migration `0639` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0636).

**Approved list for `suppliers`** (one row per bill): metrics `bills` (count) and `spend` (printed total, baht); dimensions and filters `supplier`, `bill_type` (the single type its lines share, else "Several types"), `vat` (printed or not). Bucketed on `bill_date`. Voided bills, duplicates and bills with no day are left out. Notes and photos are never selected. Drawer rows link to `/bills/list#bill-<id>`, only for a login that can open bills.

**Overlap with Expenses, said plainly:** Expenses already totals spend per supplier per line type, gated by `reports.expenses`. This subject is per bill and gated by the bills card, so a person who can open bills but holds no report card can chart them. Deliveries was already a subject, so it was not taken instead.

Proof: `supabase/harness/report_explorer_suppliers.sql` (rolled back; proves nothing about anon).
