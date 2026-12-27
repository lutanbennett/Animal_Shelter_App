# Bills list speed (#bslow t1, t9), 2026-12-27

**Measured (dev, `next dev`, machine busy, so indicative only):** /bills/list 15.5 s and 2048 KB before; about 10 s and 717 KB after. Server data reads were about 3.4 s of that (options 2 s); the rest is rendering 100 bills in dev mode. Words search page: about 5.5 s both.

**Cause of the size:** the bill form's choices (all suppliers, animals, visits) and the list of other bills were passed as props to the Change button on every bill, so 100 bills sent them 100 times. They are now sent once through `BillOptionsProvider` (`src/app/bills/list/BillOptions.tsx`).

**Other changes:** 50 bills a page (was 100). Words search reads matching lines first (limit 2000), then fetches those bills, instead of inner-joining every line. The visit picker offers the newest 300 plus the visits the listed bills (or `?visit=`) name; it used to read every visit.

**Not done / findings:** the form still loads all suppliers and animals on the server (needed for filters and names). An index on `bill_lines.description` (trigram) would speed the words search; not added (no migration this batch).
