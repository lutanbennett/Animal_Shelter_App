# Residents list after Lutan's review (#pgchk)

The agreed changes are listed in docs/page-checks/residents.md. Choices made while building:

- **iPad buttons are one CSS rule** (`globals.css`, `pointer: coarse` and 768 px up, on `[data-action]`), not edits to every component. A PC with a mouse is unchanged.
- **The filter bar is decided by CSS until pressed**, so it does not jump on load: open only at 1024 px and up with a mouse or trackpad.
- **Photos are a second read** of the 50 residents on screen (`src/lib/residents/list-photos.ts`), so no migration. Images load lazily at 160 px.
- **If the photos are too slow on production, the fallback is Lutan's camera mark** (green approved for public, red photo but none approved, nothing for no photo, medical excluded). Add a shape difference as well as colour.
