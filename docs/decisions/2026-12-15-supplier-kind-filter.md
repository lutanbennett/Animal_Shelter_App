# Supplier filter by kind: a chosen kind shows only suppliers set to it (#sfilt t1)

**Decided:** Lutan asked for it (backlog `#sfilt`). In Settings, Suppliers, choosing a kind lists only suppliers that declared it, or a group above it or a kind beneath it (`relatedKinds()` is unchanged). A new **No kind set** choice lists exactly the suppliers with no kinds. The line saying unclassified suppliers appear under every kind is removed.

**Not meant to agree, and a later session must not "fix" it.** `matchesKind()` (the screen filter) now treats an unclassified supplier as matching nothing when a kind is chosen. `kindsForSupplier()` in `src/lib/bills/entry.ts` and `account-kinds.ts` answer a different question: what may this supplier be billed for. There an unclassified supplier must still mean anything, or a bill for a new supplier could not be entered. They read the same data on purpose with different rules, and were left untouched.

**Proof (dev, login holding only the suppliers card):** 10 suppliers. Every kind no supplier declares shows "Showing 0 of 10"; Food 1; No kind set 9; the old note is gone.

**Found, not fixed:** nothing.
