# Page icons match their subject

2026-12-29. Lutan: Origins "should not be a knife and fork these are the origin stories", and The shelter
"needs to be something else as settings also use the gear icon".

- **Origins** is `BookHeart`. Plain `BookOpen` was not free: it is the user manual.
- **The shelter** is `Warehouse`, as `NAV_ICONS.shelter`. A house was not free: it is Home. The gear means Settings only.
- **Seven more pages had the food icon** because their route entry was copied from the one above. The four
  "Add new" pages now wear their list's icon, Units a ruler, Stocktaking the clipboard stocktake already uses.
- `src/lib/menu/page-icons.test.mjs` refuses the food icon on any page whose address is not about food, and any
  icon shared by two subject headings or with Settings.
