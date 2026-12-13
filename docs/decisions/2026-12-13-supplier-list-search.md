# Suppliers list: search and kind filter run in the browser (#sfind, 2026-12-13)

**Where:** in the browser, over the rows the page already loads (no limit, no pagination). One PostgREST `.or()` cannot span
`suppliers` and the embedded `supplier_locations`, so a server filter would need two queries or a view. The page now also
reads the live branches (one query). `src/lib/suppliers/filter.ts` holds the rules.

**When this is wrong:** once the list needs pagination, or passes about 500 suppliers or 1,000 branch rows (PostgREST's default row
cap silently truncates there). The real row count was not measured. Then move the filter to a view.

**Choices:**
- Every word typed must be found, anywhere on the supplier or a live branch. Archived branches are not searched. The archived
  supplier toggle is unchanged.
- Kind filter: a supplier with no declared kinds matches every kind (0523). Choosing a parent kind includes suppliers of its
  children, and choosing a child includes suppliers of its parent. The select is not drawn when no kinds can be read.
- Rows filtered out are hidden, not unmounted, so a half-edited row keeps its text.
