# 2026-12-21 - Tax and currency follow the shelter's setting (#regst t2, t3)

Spec: `2026-12-20-regional-settings.md`. Migration: none.

## How the words are carried (deliverable 3, English and Thai)

No sentence became a template function. The dictionaries already name the shelter through `{shelter}`, filled where the dictionary is handed to a reader (`getT()` on the server, `I18nProvider` in the browser). The same place now fills five more words (`src/lib/i18n/shelter-prose.ts`, `fillRegionWords`):

| In the dictionary | Becomes | Thai shelter gets |
|---|---|---|
| `{tax}` | the tax's own name ("GST") | `VAT` |
| `{taxTh}` | the same, but for the Thai tax the Thai words | `ภาษีมูลค่าเพิ่ม` |
| `{taxRate}` | the rate as saved ("10", "7.5") | `7` |
| `{money}` | the currency code | `baht` |
| `{moneyTh}` | the currency code | `บาท` |

For Thailand's values every one gives back the text that was there, letter for letter: the whole filled dictionary, 14,428 English and 14,435 Thai entries, was compared with `main`'s and differs in one entry, the console's own sentence (deliverable 9). Money formatted the same way: 104 comparisons of the four formatters against the old file, 0 differences.

Placed in the bills entry form and page, the bills settings (kind rules), the three `bill.vat_*` error codes and the supplier "is a vet" hint. A shelter in Thai that names its tax "GST" reads "GST" where the Thai label used to say the long Thai phrase.

**Code names stay `vat`**: `vat_amount`, `vat_rule`, `vatApplicable`, `vatCheck()`, the import's column headings and the `vat.ts` file name. They are names, not words on a screen.

## The rate and the box (3, 11)

`vat.ts` takes the rate as a parameter that defaults to 7: `vatCheck`, `lineVat`, `addVatOffer` use `rate/(100+rate)`. The bill form reads the rate from the context. **No tax** (`tax === null`): the bill's tax box, the per-line boxes, the "does not match" check and the "add the tax" offer are not drawn, and every saved line says it carries none. **A bill that already holds a tax amount still shows the box** with that figure. A tax at zero is a name with rate 0, drawn as normal.

## Currency (5, 7)

One helper family in `format.ts` (`formatBaht`, `formatBahtPrice`, `formatBahtExact`, `formatUnitCost`, `formatCurrency`) now takes an optional currency and defaults to THB. The "only currency" comment is gone. An unknown but well-formed code (`QQQ`) prints the code and the number; a malformed one prints as typed; neither throws. Decimals follow the currency (yen: none); a unit cost keeps its four places. **Nothing is converted**: the number is the number.

## Read once, never in the browser (8)

`shelterRegionOfRequest()` (`shelter-settings.ts`, React `cache`) reads the shelter's own row with the admin client, as `shelterNames()` does, once per request that renders a page: **one indexed read of one row**. The layout hands three plain values (name, rate, code) to `I18nProvider`; `getT()` returns the same region. Any failure, no request scope or no shelter gives the Thai values. It answers for a signed-out visitor too (it does not use `shelter_region()`, which is for logins). Public pages were NOT changed (10): none shows money that follows the setting today.

## Every place money is shown (6)

**Now follows the setting:** the bill form, All bills list, Owed, Utilities, Vet costs, Import (preview), the slip reference line, Expenses (every figure on the page), Deposits and the close-deposit button.

**Stays baht on purpose:** PromptPay and the Thai pay line on the shop's checkout; the Thai e-donation file and tax-pack exports (Thai filings); the shop's prices (`price_thb`, stored in baht); donation receipts (receipt country is not this setting).

**Not done, and what it needs:**
- Everything else that prints `฿`/`baht` directly: maintenance, cashflow and its chart, diets and medicine stock, clinics and clinic visits, deliveries, campaigns and appeals, donations screens, dashboard, the tax pack screen, the "baht" words in other dictionary labels. Each needs the same one-line change (`region.currencyCode` as the last argument) and a decision on whether the screen is the shelter's own money.
- **`save_bill()` (0527) works out an untyped line's tax in SQL at 7/107.** A shelter with another rate would be stored 7%. The screen sends "no tax" on every line for a shelter with no tax, and typed figures are stored as typed, but an untyped line at another rate needs a migration that reads `shelter_region()`. Not mine (no migration in this stream): for the planner to file.
- The exports (`bills/export`, expenses CSV) still use English/Thai headings with baht where they name it.

## Not done in the browser

The Thai screens were driven on dev (bill form, Expenses) and read as before. The Australia pass on `test-shelter-2` was NOT run: auto mode refused editing that shelter's region row, so no non-Thai screen was driven; Australia is proved by the unit tests only.
