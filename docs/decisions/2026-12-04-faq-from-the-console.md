# The product FAQ is edited from the console (`#fqcon`), 2026-12-04

Lutan, 2026-12-03: *"Need to be able to update the FAQ from the console."*

## Shape: neither (a) nor (b) of the item. The store that already exists.

`platform_content` (0441) holds one row per (page, key) with `en`, `th` and a free-text key, and a new page or key is rows, never a
migration. `/platform/content` already edits it, bilingually, behind `is_product_admin()` + aal2. So an ordered, bilingual list
fits with **no migration and no new table or card**; a second table and a second editing pattern would be pure duplication.

Page `faq`: `q.<id>`, `a.<id>` (English and Thai), `src.<id>` (the record the answer came from), and `order` (a JSON array of live
ids in its `en` column). Code: `src/lib/site/faq-content.ts`; screen `/platform/content/faq`; page `/platform/faq` reads it.

- **Day one:** no `order` row, so the dictionary's nine questions are the page (ids `d0…`). An empty store changes nothing. After
  the first save the store is the only source; the dictionary text is the seed it started from and is left in code as that seed
  (removing it is a later tidy, not done here, so the page can never read empty).
- **Traceability (the 2026-12-01 decision's reason):** every question carries a visible, editable *Where this answer comes from*
  field, pre-filled for the shipped questions from that decision's table. It is stored beside the answer and never drawn publicly.
  It is a prompt and a record, not an enforcement: nothing stops a blank source, which the editor shows empty.
- **Order:** Move up / Move down; the list is saved whole, with the order, in one atomic call.
- **Removal is never silent:** a confirmation naming the question, then the question leaves `order` but keeps its rows and is listed
  under *Taken off the page* with Put back. Nothing is deleted from the database.
- **Thai:** the Thai page shows English wherever the Thai is blank (widen, never narrow); the editor says so under each such question.
- **Access:** the existing gate, a list of people (`is_product_admin()`, Lutan 2026-11-18) and not a card, so no card was created and
  `check-cards-count` is untouched. Controls are drawn only at aal2, which the database function demands.

## Controls and the check each asks
Save changes, Add a question, Move up/down, Take off the page, Put back: all drawn only when `hasTwoStep()`; the one write is
`saveProductContent` -> `product_admin_set_platform_content` (`is_product_admin()` + aal2 in SQL).

## Found, not fixed
`src/app/platform/content/page.tsx` contains literal NUL bytes (`p.id + "\0" + s.key`), so Edit-style tools treat it as binary.
Harmless at runtime; a `"\u0000"` escape would be safer. For the planner to file.
