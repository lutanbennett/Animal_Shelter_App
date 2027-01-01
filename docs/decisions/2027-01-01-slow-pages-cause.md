# Why All bills, Awaiting a document and Translations open slowly (#slwpg)

Measured 2027-01-01 on dev data, signed in as admin, from the development PC (about 150 ms per database round trip).
No migration was allowed in this stream, so nothing in the database changed.

## Test site (`test.lannacare.org`, before this change), machine load 24% after the run

| Page | First load | Next two loads |
|---|---|---|
| All bills | 8.0 s | 1.8 s, 1.9 s |
| Awaiting a document | 2.0 s | 1.9 s, 2.0 s |
| Translations | 3.1 s | 2.6 s, 2.9 s |

The 8 seconds was reproduced only as the **first** load of All bills. Why a first load is slow was **not established**.
Loads 2 and 3 are the ordinary figure. Not under one second on any of the three.

## Causes

- **All bills:** no single slow query. Sign-in check, permissions, categories, bills, then the page's extras, each a
  round trip of 150 to 300 ms, on top of the reads the app's frame makes on every page.
- **Awaiting a document:** one query on the `records_awaiting_document` view takes 0.7 to 1.3 s (3.6 s once under load),
  and about the same with a type filter. It checks the row rules and "has a file" across bills, blood tests, visits and
  residents before it can order and count them. Making it faster is SQL, so it was left. Which part of the view
  dominates was not established.
- **Translations:** its database reads ran one after another. It also reads every row (about 380 KB of labels, 320 KB
  of prose, 230 KB of product-site lines) and then draws 40 per section. That half is the same kind of fault as `#pgown`.

## Changed

- Translations starts its three groups of reads together. Data span in the dev server log, machine load 65 to 100%
  (a sibling stream was building): before 4.2, 4.7, 4.8, 11.4, 7.4, 5.4 s; after 3.0, 4.4, 3.7, 2.5, 1.7, 1.4 s,
  interleaved before/after/before/after. The load makes these rough; the direction is consistent, the size is not
  reliable.
- All bills reads the categories alongside the bills on the plain list. It saves one round trip; the timings could not
  tell it apart from noise.

## Left, for the planner to file

1. Awaiting a document: speed up the view (needs a migration).
2. Translations: send only what the chosen filter and section show (fits `#pgown`).
