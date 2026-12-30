# A simpler header on the animal page (#anhdr t1, t2)

- **Since** is the arrival (intake) date, not the current placement's start; the move dates stay on the Housing page. A resident with no intake date shows no Since rather than a placement date under that name.
- **One Share button** passes on the public share address (`getShareOrigin()`), with the phone's share sheet where there is one and the clipboard otherwise. The RFID card's address is no longer on this page; the residents list has a copy icon on every row.
- **Record chip** stays in the header only for a login holding `resident.microchip` without `resident.record` at edit, the activity Edit's own page asks. Edit already had the chip fields. The "ready for adoption but no chip" nudge and the "No microchip recorded" line went from this header only; the clinic visit page and Procedures tab are unchanged.
- The header shows the chip number without its implant date (Lutan, 2026-12-30). The date is still kept and edited in Edit.
- "Size not set" is a new key (`sizeMissing`); the Diet page keeps the longer sentence, which tells the reader what to do there.
