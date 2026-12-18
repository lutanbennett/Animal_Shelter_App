# 2026-12-18: the pre-0564 clinics copy is dropped, and a discount carries its own VAT

`0570_clinics_drop_discount_vat.sql`. Two stories, one migration.

## #orgcl t9: the drop
`private.clinics_pre_0564` and the read-only `public.clinics` view (both kept by 0564 for "a release later") are dropped. Step zero: a grep of
`src`, `worker`, `scripts` and the migrations after 0564 found no reader. The two hits left were a harness line that read the view
(`organisation_clinic_switch.sql`, removed) and a name in `worker/uat-refresh-plan.mjs`'s list of tables a refresh skips (harmless: it names a table that no longer exists).

## #bdisc t4: Lutan's answer (a), 2026-12-18
The discount carries its own negative share of the VAT, so a discounted bill reconciles with the VAT printed on the receipt.
- `bill_lines_vat_sane`: a price of 0 or more keeps `0 <= vat <= price`; a price below 0 takes `price <= vat <= 0`. Only Discount and Deposit lines may be below 0 (0543's trigger), so a normal line with a negative VAT, or a discount with a positive one, is still refused (harness `0570_discount_vat_harness.sql`).
- `save_bill()`: the "VAT over the price" test compares sizes. Nothing else in it changed; its existing "7/107 of the price" arithmetic already gives a minus for a minus price.
- The bill form: a discount line with no choice made takes VAT when any item line does, and sends it, so nobody types it.
- The loader (`spreadVat`): the receipt's VAT is spread over every line that carries VAT, the discount included (a minus share). A Deposit-applied line carries none, as its VAT sits on the deposit's own bill.

**Does the share follow the VAT mode (inclusive/exclusive)?** There is no per-bill VAT mode in the code. Every price is VAT-inclusive, an item's VAT is `price * 7 / 107` (`lineVat`, `save_bill`), and the discount uses the same rule, so it follows whatever an item does.

## #orgcl t5
`list-old-vet-costs.mjs` no longer exists: it went with the old money columns (#bdsln t17, `2026-12-17-old-money-columns-retired.md`), so there is no typed visit cost left to find on any shelter. Nothing is left on Lanna, and the two trial-1 rows went with the column. The task is closed, not rewritten.
Chao Guay (2)'s 310 THB stays as recorded in its old note: if the upload did not bring that bill in, enter it as a bill with a Vet appointment line naming the visit.
