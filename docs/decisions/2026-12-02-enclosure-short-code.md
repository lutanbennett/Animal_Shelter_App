# An enclosure gets a short code (#ecode)

**Why:** an enclosure's QR tag lives outdoors on a fence; it carried a uuid (63 characters, 37x37 modules) while a resident's indoor card (`/r/R-0042`) is 29x29. Scan tolerance tracks module size, so the outdoor tag had the finer squares.

## Measured with the repo's own encoder (`qrcode-generator`, error correction M), 100mm tag, this PR
| URL | chars | modules | module (100mm, no quiet zone) |
|---|---|---|---|
| `https://cooperjaidee.org/e/<uuid>` (before) | 63 | 37x37 | 2.70mm |
| `https://cooperjaidee.org/e/E12` (after) | 30 | 29x29 | 3.45mm (+28%) |
| `https://cooperjaidee.org/e/E123` | 31 | 29x29 | 3.45mm |
| `https://cooperjaidee.org/r/R-0042` (resident card) | 33 | 29x29 | 3.45mm |
| `cooperjaidee.org/e/E12` (no scheme, NOT used) | 22 | 25x25 | 4.00mm |

Codes up to E999999 stay at 29x29 (version 3). With a 4-module quiet zone inside the 100mm plate the modules are 2.22mm before and 2.70mm after. **For `#qr3dp`:** print the `https://` code form; the 10cm plate gets 3.45mm modules (2.70mm if the quiet zone is inside the plate), the same as a resident card.

## Choices
- **Format:** `E` + number, no padding (`E12`). Residents use `R-` + 4 padded digits; the dash and padding were dropped only because every character is cost on a QR. Matched otherwise: a sequence feeding a column default (0045), unique per shelter with NULLS NOT DISTINCT (0383): `enclosures_short_code_key unique nulls not distinct (shelter_id, short_code)`. The sequence itself is global (as residents'), so gaps are possible and harmless.
- **Backfill:** existing rows get codes in `created_at` order inside the migration, one nextval per row; cost is linear and fine for hundreds. Lifecycle pseudo-enclosures get codes too (never shown; the view excludes them).
- **Lookup:** `/e/E12` is looked up inside the request's own shelter (new view column `in_this_shelter`), since codes repeat across shelters. A uuid stays global, as before. Case-insensitive (`e12` works).
- **No-scheme form: NOT used.** Not tested on any phone; the `https://` form was chosen and the other is untested. Do not ship it without a real-phone test.
- **Old uuid URLs keep working** (`/e/<uuid>` unchanged, staff still redirected). I do not know whether any uuid tags are printed; `#qr3dp` has not printed any as far as the backlog says.
- Tags shown in the app (`CopyTagLink` on the enclosure list and hub) now carry the code.
