# Supplier payees: the names money is paid to (#bphfl t13, 0573)

A slip's payee is the legal company; a bill's supplier is the shop. `suppliers.name` stays the trading name. The new table `supplier_payees` holds names money is paid to.

- A row points at a supplier OR is a processor (`is_processor`, no supplier: "read the note instead"). A check enforces exactly one; a trigger refuses a name that is a processor on one row and a supplier on another, so a gateway can never read as a shop.
- One supplier, many names; one name may point at several suppliers (one company, several shops). Duplicates per (shelter, name, supplier) are refused, case and spaces folded.
- `source` is `typed` or `learned` (document-first): learning inserts, it never updates, so a person's row is never overwritten.
- Policies: read = the screens that already name a supplier (as `supplier_locations`, 0510); write = `suppliers.directory`. Per-shelter restrictive policies as 0392. No new card.
- Not built: the learning step. Nothing today confirms a slip against a bill (a slip is a file attached to a bill with purpose `payment_slip`; nothing reads its contents), so it follows t14's confirm step (new task t15).
- Learners who lack `suppliers.directory` cannot insert under these policies; whoever builds t15 must decide whether the learning insert runs under a bills card or server-side, and record it.
