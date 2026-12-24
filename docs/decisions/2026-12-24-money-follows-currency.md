# Money follows the shelter's currency outside bills and Expenses (#regst t10 parts 1 and 3)

2026-12-24. Stream `regst-money`. Follows `2026-12-21-tax-and-currency.md`.

**Converted (the shelter's own money, passes `region.currencyCode`):** appeal progress, appeal pages and cards (public and staff, via a `currency` prop),
campaigns list and detail, donations list, donor history, e-donation list, donation form, tax pack, awaiting documents, clinic visit cost (page and resident
section), vaccine type price, unit price panel. Maintenance, cashflow, diets, medicine stock, clinics, deliveries and the dashboard were already done.

**Left fixed on purpose:** the donation receipt PDF (`src/lib/donations/receipt-pdf.tsx`, its own Thai-language baht formatter: a Thai tax receipt is baht),
and the merch shop and checkout, whose prices are set in baht by the product.

**Not done:** the Australia browser pass. Editing another shelter's region row was refused for the earlier stream and not worked around here; the unit tests
(`currency-screens.test.mjs`) prove the call sites. Filed as a new task for the planner. `save_bill()` stays t10.
