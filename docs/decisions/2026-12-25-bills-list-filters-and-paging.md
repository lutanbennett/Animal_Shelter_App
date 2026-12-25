# Bills list: filters and paging (#bfind t1, t2)

**2026-12-25.** `/bills/list` read at most the newest 100 bills and had only an invoice-number box.

- **Filters ride in the address** (`supplier`, `from`, `to`, `min`, `max`, `animal`, `words`, `q`, `page`), so a filtered view can be bookmarked. Every one is applied in the database query; nothing is filtered in the browser. A malformed value (bad date, non-number, non-uuid) is ignored, not an error.
- **Amount is a range** (from / up to, either may be empty), not an exact figure: an exact figure is a range with both ends equal, and a range also finds "about 2,000".
- **Animal and words match bill lines**, not the bill: PostgREST inner embeds of `bill_lines` under their own aliases (`hit_animal`, `hit_words`), so a bill with no matching line drops out while the lines drawn stay the whole bill. Animal and words are each matched on a line; they are not required to be the same line.
- **Words search a line's description only** (what the brief named); the invoice-number box still searches the number. The bill's own note is not searched.
- **Paging**: `.range()` with `count: "exact"`, 100 a page, Previous / Next links that keep every filter, and a line "N bills match. Showing a–b." This reaches every bill, with no 1,000-row cap since only one page is read at a time.
- **Access unchanged**: the page still asks `bills.all` at read, and no control was added that its cards did not already show.
- No migration.
