# Supplier kinds: the app half of #skind (2026-12-12)

- **Built ahead of `#bdsln`'s design.** The backlog note said the picker waits on it; the stream brief assigned the work.
  The declaration is a fact about the supplier either way. If a kind becomes a fact about a bill's lines, only the two
  bill forms change.
- **Nothing ticked means every kind.** No back-fill.
- **A declaration orders the list, it never hides.** An account lists first when its own key matches, or its supplier
  declared the kind or the kind's parent; a blank account of a supplier that declared nothing lists first as before. The
  rest sit under "Set up for another kind of bill" (`src/lib/bills/account-kinds.ts`). An account's own key still
  counts, so keying Makro to Food and declaring Cleaning lists it on both.
- **The utility form gained the same heading** (it hid other kinds' accounts before), once a kind is chosen.
- **An account follows its supplier only through its matched branch** (`bill_accounts.supplier_location_id`). An
  unmatched account reads as it did.
- **A failed kinds write on create** still saves the supplier and says so: refusing would invite a retry that collides
  with its own name.

## Found, not fixed

- `bill_kinds_select_perm` (0305) does not ask `suppliers.directory`, so a login holding only the Suppliers card reads no
  kinds and is not shown the picker. Needs a migration; belongs with `#sdcrd`. Driven: a login holding only `suppliers` gets no picker.
- `#sdcrd` still stands: `suppliers_update_perm` does not ask `suppliers.directory`. The new write does:
  `supplier_kinds` insert and delete ask it and nothing else.
- Kind names are one-language data (`bill_kinds.label`), so they read in English on the Thai screens, as on the bill forms.
