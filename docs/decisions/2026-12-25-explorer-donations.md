# Report explorer: donations as the sixth subject (#xprpt t5)

Lutan chose the subject on 2026-12-25. Migration `0631` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0628).

**The approved list for `donations`** (one row per `donations` gift):
- Activity asked first: `donation.receipt`, 42501 naming it. It is what the Donations page (`requirePermission`) and the `donations` / `donation_lines` select policies ask. No new card.
- **Money needs no second card here.** The Donations page already shows each gift's amount to `donation.receipt`, so `reports.expenses` (which gates spending) is not involved; the explorer shows nothing that page does not.
- Metrics: `gifts` (count), `amount` (baht: the sum of the gift's lines; an in-kind gift counts 0).
- Dimensions and filter fields: `channel` (`donations.method`), `designation` (general / resident / project / appeal), `appeal` (`appeals.title`, `(no appeal)` if none).
- Bucketed on `donations.received_on`. Anything else raises 22023.
- **Donor privacy:** the donor's name is never selected. The drawer label is channel and designation only.
- Drawer rows link to `/management/donations/<id>`; the subject itself requires the activity that page asks.
- Financial year grain (#2755, `shelter_fy_start_month()`): not added; it would be easy, as a further grain computed from that function.
- Lao: no explorer area exists under `src/lib/i18n`; the fallback applies.

Proof: `supabase/harness/report_explorer_donations.sql` (rolled back; proves nothing about anon).
