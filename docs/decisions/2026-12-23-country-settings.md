# 2026-12-23: a country's settings are entered once (#regst t11, migration 0607)

Lutan, 2026-12-21: enter Thailand's settings once, assign them to every Thai shelter.

- **`public.countries`** (code, tax name, tax rate, currency, optional zone), seeded from the shelters' own values. Dev held one distinct region, `TH | VAT | 7 | THB | Asia/Bangkok`, so one row.
- **Recommendation (a) of the task was built:** the shelter points at the country, so changing it reaches every shelter in it. A per-shelter override is NOT built: no shelter differs today, and one is a separate piece of work if it appears.
- **`shelter_region()` keeps its shape.** It reads through the country row; where a shelter's country has no row it falls back to the shelter's own 0589 columns, and with no shelter at all to the Thai values (`is_fallback`). `src/lib/region.ts` and every reader are unchanged.
- **The old columns are KEPT** (`tax_name`, `tax_rate`, `currency_code`, `time_zone` on `shelters`): they are the fallback, and `product_admin_set_shelter_region` still writes them. Dropping them is irreversible and nothing needs it yet.
- **Console:** the shelter form is a country picker (`product_admin_set_shelter_country`, refuses a country with no row) plus one editor for a country's own settings (`product_admin_set_country`). Both are product-admin plus aal2, registered as named exceptions like 0589's, not cards.
- **Proof:** `supabase/harness/0607_countries_harness.sql`: two shelters on AU read 10, the country changed to 12.5 and both read 12.5, a country with no row falls back, an unknown country is refused.
- Zone is stored on the country but not editable yet (nothing follows it).
