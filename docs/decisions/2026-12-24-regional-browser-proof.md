# Regional browser proof: the bill form, bill list and Expenses on an Australian shelter (#regst t12)

2026-12-24. Stream `regst-australia`. Follows `2026-12-24-money-follows-currency.md`.

**How a dev login legitimately sets a region (why it was refused twice).** Only a product administrator at aal2 may write it
(`product_admin_set_shelter_country`, `product_admin_set_country`, 0607). A shelter Admin may not, and must not. The route: `node scripts/dev-signin.mjs admin --port N --aal2 --product-admin`
(dev/test project only, `#dvpad`), then `/platform` -> the shelter -> Contact tab -> "Use this country". Nothing was written with the service role or SQL.
The only country on dev was TH, so Australia was entered through the same screen: AU, GST, 10, AUD (the zone is not on that form, so it is empty and the shelter's own is kept).
Shelter used: `pcf-proof` ("PCF proof shelter (disposable)"), driven with `DEV_SHELTER_ID=<its id>` and a login made with `--shelter pcf-proof`.

**FAULT FOUND AND FIXED (not t10's).** `shelterRegionOfRequest` read only the shelter's own old columns, so choosing a country changed nothing on any page: after
"Use this country" the shelter row held `AU | VAT | 7 | THB` and the bill form still said baht, VAT and 7/107. The SQL `shelter_region()` already let the country row win; the app did not.
Now `regionFromRows()` (`src/lib/region.ts`, tested) lets the country's tax and currency win and keeps the shelter's zone when the country has none, as the SQL does.

**What the browser then showed on the Australian shelter (English, then Thai via the `locale` cookie):**
- Bill form: labels "Total (AUD, GST included)", "GST on the invoice (AUD…)", "Price (AUD)", "Has GST"; the check line "GST on the lines: $5.45. On the receipt: $5.45." Thai: the same with Thai words.
- A bill with a typed-GST line (60, GST 5.45) and a second line (50) saved ("Recorded." / "บันทึกแล้ว") and read back on the list as $110 / $60 / $50, billed 20 Dec 2026 (Thai: 20 ธ.ค. 2569).
- Expenses, both languages: "Total for the year: $110" then $220 after the second bill; Food $60, Other $50 per bill; month "Dec 2026" (English) and "ธ.ค. 2569" (Thai).
- **t10's known gap, seen:** a bill whose line says "Has GST" with no typed amount was REFUSED ("The GST on the lines does not match the GST printed on the receipt"), because `save_bill()` works that line at 7/107 (3.93) while the form works it at 10% (5.45). Not fixed here: it is a migration.

**Found, not fixed, for the planner to file:**
1. Thai-language pages on an Australian shelter show the Buddhist-era year in dates ("20 ธ.ค. 2569") while Expenses' own headings say "ปี 2026". Whether the era should follow the shelter's country rather than the language is a decision.
2. Thai bill-form label "GSTในใบแจ้งหนี้" has no space between the tax name and the Thai word (the tax name is spliced into the sentence).
3. Expenses type names "Food" and "Other" are English on the Thai page (they are the dev kind labels; not checked whether they are untranslated for every shelter).
4. The dev database now has an `AU` row in `countries`, left in place (no screen deletes a country). The login `dev-signin-admin@example.invalid` is on `product_admins` on dev; it is shared, so it was not removed.

**Put back:** `pcf-proof` is set back to TH. Its two proof bills stay (dev data is disposable).
