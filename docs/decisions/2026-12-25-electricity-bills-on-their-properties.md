# Electricity bills loaded onto their properties and accounts (#blimp t46, #mtred t5)

Lutan, 2026-12-25: electricity goes in now; water bills do not, they still need work.

- The load file is built from the utility import by place and kind only: electricity rows with a place, minus the one written off
  (bill 478). The place text maps to the property by the private accounts file; the account is that property's PEA account, so the
  loader creates **no** provisional meter account and every reading hangs off a real customer number.
- Water pump is placed by account, as the earlier note said: every Don Pao electricity row goes to it. The three bills flagged
  for a photo check were read: the customer number on all three is the Water pump account's, so the address was right.
- Eight electricity bills already on production had no property. They are placed from their photos (customer number on the receipt
  or the registered name), by `scripts/place-electricity-bills.mjs` from a private map. It refuses an entry that does not match exactly
  one unplaced line, and it also clears the line's unallocated flag, because a utility line with a property is not unallocated.
- `scripts/check-electricity-readings.mjs` answers mtred t5 read-only, by bill id: reading account vs line account, account property vs
  line property, and opening figure vs the account's previous closing. The third is a flag to look at, not proof.
- Not done here: the water bills, bbase t36, photo attach. Production apply needs `.env.deploy.production`, absent from a worktree.
