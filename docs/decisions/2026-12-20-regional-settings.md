# Regional settings: country, tax, currency and time zone on the shelter (`#regst` t1, migration 0589)

Nothing reads these yet, so nothing a Thai shelter sees changes. Every existing shelter was given Thailand, VAT at 7, baht and `Asia/Bangkok`.

## Shape: separate columns, not one jsonb block

`shelters.country_code`, `tax_name`, `tax_rate`, `currency_code`, `time_zone`. `receipt_issuers` is jsonb because it is a free-form block read whole by one
function; `languages` is an array. This is five small scalar facts that each need their own check, so columns let the database refuse a bad one
(`^[A-Z]{2}$`, `^[A-Z]{3}$`, rate 0 to 100) without a function parsing a blob, and the later readers (`vat.ts`, `format.ts`) select only what they need.

- **No tax is `tax_name` null AND `tax_rate` null; a tax at zero is a name with rate 0.** A check keeps the two together, so neither can be half-set.
- **The zone is an IANA name**, checked against `pg_timezone_names` by a trigger (a CHECK cannot read a catalogue view). Section A of
  `2026-12-20-time-zone-report.md` is followed.
- **Not recorded twice:** the zone lives only in `shelters.time_zone`. `shelter_time_zone()` (0197) still answers the literal; making it read the column is `#regst` t7.

## Receipt countries: unchanged, and not this setting

`src/lib/donations/issuer.ts` keeps `TH`/`US` and its SQL twin. A shelter's country is the country it is in; a receipt's country is the country whose tax
authority it is for, and a shelter in Thailand may issue a US receipt. The two can legitimately differ, so neither reads the other. No receipt was changed.

## Defaults, fallback, readers

- Columns are added WITH defaults (TH, VAT 7, THB, Asia/Bangkok), so existing shelters are filled once and a re-run never overwrites a value. A new shelter, however it is made
  (`product_admin_create_shelter`, trial, `scripts/demo-shelter.mjs`, UAT refresh), takes the column defaults; none of them lists the new columns, so none needed changing.
  The three that cannot be absent are `not null`; tax may be null (no tax).
- **One reader in SQL:** `shelter_region()`, for the caller's own shelter, no argument. If no row answers it returns the Thai values with `is_fallback = true`.
  **One in `src/lib/region.ts`** (`parseRegion`, `readShelterRegion`, `FALLBACK_REGION`), tested. The fallback is in those two places only.
- Shelter logins may read their region (`shelter_region()`); no login may write it: the one write is `product_admin_set_shelter_region()`, product administrator at aal2,
  owner `rls_definer`, with the zone deliberately not a parameter.
- `product_admin_shelters()` is NOT widened (restated many times; a restatement silently undoes later ones): `product_admin_shelter_regions()` is its own function.

## The console form

Beside Names, drawn only to a product administrator with the second step. Country, tax name, tax rate and currency are editable and the form says in words that
**the app does not use them yet**, so a saved change changes nothing anyone sees. The zone is shown and not editable, with a sentence saying it becomes editable once the app follows it.
**Changing a value never restates anything saved:** nothing reads these, and when t2/t3 do, an amount is a number and only its presentation follows.

## The record of changes

Neighbouring settings (names, receipts) write no audit row (`audit_log` is per shelter and these are console writes), so none is written here either. Not done on purpose.

## Found, for the planner

Format only: country and currency are two/three capital letters, not checked against the ISO lists (a list in SQL would be a second copy to keep). The tax and currency readers (t2, t3) should validate what they display.
