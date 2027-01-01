# Translations reads in full only what it draws (#pgown t9)

The page already sent the browser 40 rows per section, but read every translation to do it, and sent every product-site line.

- A first pass reads each row's state only (no English or Thai). Counts, the Show filter and the 40-per-section pick are worked
  out over every row from that. A second pass reads the picked rows in full, by id, in chunks of 150.
- The product-site section is capped at 40 too; ?group=product_site opens it, ?product=all lists approved lines (it was a button
  holding every line in the browser).
- No migration. label_translations() still computes every label on each call: the saving is in what leaves the database and what
  the browser gets, not in that function's own work, and the page now calls it twice or more.

Measured on dev, admin, headless Chrome, before and after swapped in one dev server; load is the PC's CPU over each page load.

| View | Before (bytes, ms, load) | After (bytes, ms, load) |
|---|---|---|
| Default | 1.06 MB; 4814, 4637, 5990 ms; 63-89% | 0.81 MB; 3861, 3533, 4330 ms; 52-73% |
| Show all | 1.85 MB; 6500, 4986, 5127 ms; 66-95% | 1.61 MB; 5239, 4608, 6046 ms; 57-80% |

The size fall is certain. The time difference is not: the load was uneven. A second round was discarded (the dev server was
recompiling after the file swap and served an empty page on both sides).

Found, not fixed: rows inside a section have no fixed order (label_translations() orders by section and table only), so an edited
row can move, and which 40 show can change. This was so before.
