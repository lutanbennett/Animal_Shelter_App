# All bills is one row per bill (#blrow t2)

- **The list has its own loader** (`src/app/bills/list/rows.ts`). It does not call `loadBillCards`: no form options, readings, attachment names or Drive URLs. It reads attachment `owner_id` and `purpose` only, to draw the two marks. `bill-card.tsx` now serves the bill page alone.
- **"No receipt"** means no page on the bill (a payment slip is not one), none filed on a vet visit its lines name, and none held while Drive is disconnected. A closing entry never carries the mark. A bill whose invoice is declared never coming still does: the receipt is missing.
- **"What it was for"** is the first line's type (Vet fee), not its free text, then "+ n more" counting every other line.
- **The bill page's "Back to the list" keeps the filters** through `?back=<the list's query string>` on each row's link. The browser's Back needs nothing: the filters are in the address. The value is only ever appended after `/bills/list?`.
- **The invoice number is no longer printed on the list**; it is on the bill's page, and the search by number still works.
