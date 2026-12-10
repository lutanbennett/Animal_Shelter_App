# A bill's category says what the money was for, not how the bill was raised (#bkind)

**Lutan, 2026-12-10:** a rule that a food bill must have a delivery is "not tenable". Most shelters cannot run the whole
purchasing, receiving and storing chain; the system "needs to be less constrained and allow these bills to be attached but not
demand it".

## What a route means now

`KindRoute` (`src/lib/bills/kinds.ts`) is the record a kind of bill is **usually attached to**. It is an affordance, not a requirement.

| Route | Offered as before | Now also |
|---|---|---|
| `utility` | its own table, needs the month covered (`utility_bills`, `bills.utilities`) | unchanged: the one kind with a table of its own |
| `delivery`, `visit`, `job`, `general` | attach to a delivery / visit / job (`stock.delivery`, `medical.visits`, `maintenance.bills`), or file as a general bill | **filed on its own as a general bill (`general_bills`, `bills.general`), nothing attached** |

`filedAs(route)` says which table a bill lands in when nothing is attached. The kind's `kind_id` is the same either way, so the
expense report still reads one line per category (`parent > kind`): there is no duplicate "Food (no delivery)" category and no
split history. The write path needed no change: `general_bills.kind_id` already accepted any kind (0305).

## Cards, unchanged

Nothing here is a role rule and nothing is hard-coded.

- Filing a bill on its own asks **`bills.general`** (utility kinds: `bills.utilities`), read from `recordGeneralBill` in
  `src/app/bills/actions.ts` and from `mayFileRoute` in `kinds.ts`.
- Attaching to a delivery / visit / job still asks `stock.delivery` / `medical.visits` / `maintenance.bills`, in their own actions.
- `kindsFor()` offers a kind when the login holds the card of **either** path. The filing button is drawn only when the login can
  file that kind alone (`canFileAlone`, from `mayFileAlone`, the same function the action's check mirrors); a login with only
  `stock.delivery` sees Food and can attach it to a delivery, and is not shown a button that would be refused.

## Place and supplier on a plain bill (the open question): yes, optional

The plain form used to refuse a place and an account, so an import row naming a supplier was **rejected rather than ignored**,
leaving the supplier empty on bills whose file had it. Both are optional on every kind now (`PLAIN`, food, medicine and vet
appointments all offer them). Account matching (`#slocn`, aliases) is unchanged. Optional fields cost a person who does not use them
nothing, and refusing them costs data that cannot be recovered later.

## Import

- `kindNotHere` is gone: a `general` row may carry Food or Medicine. A `utility` row still needs a utility kind
  (`kindWrongDestination`).
- New last column **`description`** goes to the bill's `note` (0305), joined with the date note (" · ") when the date needs one.
  Row cap 2,000 and byte cap 512,000 still hold: 2,000 rows with a 40-character description is about 230 KB (pinned in a test).
- Columns remain strict: an old eight-column file is refused as "missing: description", so download the template again.

## Not done here

Adding the eight kinds (`#bcats`) is held behind this; with food and medicine fileable on their own, the duplicate categories are
not needed for the delivery-rule cases.
