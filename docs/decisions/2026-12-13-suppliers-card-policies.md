# The Suppliers card can read and change suppliers again (#sdcrd, 0537)

**Date:** 2026-12-13. **Branch:** `claude/suppliers-card-policies`. **Measured beforehand:**
`docs/decisions/2026-12-13-suppliers-card-policies-measured.md` (dev) and the planner's production read (`role-cards`).

## What was wrong

`0369_merch_shop_schema.sql` rewrote `suppliers_select_perm` and `suppliers_update_perm` from 0335's text, so it dropped
`suppliers.directory` from both and put `contacts.directory` back. A login holding exactly the `suppliers` card saw an empty
supplier list, got 404 on a supplier page, and **Add supplier** was refused (the insert passed; reading the new row back did
not). `bill_kinds_select_perm` (0305) never asked `suppliers.directory`, so the card's kinds picker and filter were not drawn.

## What changed

`0537_suppliers_card_policies.sql`, all three through `has_permission()`:

| Policy | Now asks |
|---|---|
| `suppliers_select_perm` | `suppliers.directory` (read), `stock.delivery`, `stock.purchasing`, `bills.general`, `bills.utilities`, **`bills.all`**, `maintenance.bills`, `friends.manage`, `friends.view`, `merch.manage` (read) |
| `suppliers_update_perm` | `suppliers.directory` only, using and with check |
| `bill_kinds_select_perm` | 0305's six, plus **`bills.all`** and **`suppliers.directory`** (read) |

- **`contacts.directory` is off both supplier policies.** 0338 removed it on purpose; no contacts screen reads `suppliers`.
- **`merch.manage` stays on read and comes off update.** The shop pages read a supplier's name, email and delivery method
  (`src/app/management/merch-shop/page.tsx`, `src/lib/merch/supplier-email.ts`). Nothing in the shop writes `suppliers`;
  the delivery method is saved by the supplier screen, which asks `suppliers.directory`. A policy cannot limit columns, so
  leaving it on update would have let the shop card rewrite any supplier.
- **`bills.all` is added to both read lists, which the measured file did not propose.** Re-checking what reads `suppliers` on
  `main` found the bills review form (`src/lib/bills/form-options.ts`, loaded behind `bills.all` on `/bills` and
  `/bills/list`) reads both `suppliers` and `bill_kinds`. Today every card that carries `bills.all` (`bills`,
  `correct_bills`) also carries `bills.general`, so **no card gains anything now**; it makes the policy ask what the page asks,
  so a future card holding `bills.all` alone does not get an empty picker.
- `suppliers_insert_perm` (`suppliers.directory`, 0338) was right and is untouched. No delete policy, as 0338.

## The Friends wizard's "new business" path: option (a)

`publish_shelter_friends` (`friends.manage`) alone was offered **Supplier** as a new business type in the Add a Shelter
Friend wizard, and the insert refused it (since 0338). Making a supplier is the Suppliers card's act, so the control now
follows the action rather than the action being widened:

- `src/app/management/shelter-friends/new/page.tsx` passes `canAddSupplier = can(perms, "suppliers.directory", "edit")`;
  `FriendWizard` takes it (default `false`) and drops **Supplier** from the type list without it. A draft saved under
  another login that names Supplier falls back to the first type.
- `addShelterFriend` refuses the new-supplier branch without `suppliers.directory` at edit, **before** the insert, so the
  control and the action ask the same activity. The database check is unchanged.
- Choosing an **existing** supplier as a Friend is unchanged: that reads a supplier (`friends.manage` is on the read list).

## Proved on dev, card by card (headless Chrome via `scripts/lib/driven-session.mjs`, each row read back with the service role)

| Login holding exactly | Result |
|---|---|
| `suppliers` | List shows rows; kinds picker drawn on Add and in Edit; **Add supplier** saved and read back; **Edit → Save** changed the phone, read back; supplier page and **Branches** open; **Archive** set `archived_at` and the reason. API with its token: reads suppliers and `bill_kinds`, updates 1 row |
| `run_merch_shop` | Reads suppliers, updates 0 rows; shop page opens |
| `contacts` | **Still reads suppliers**, updates 0 rows. It reads because the card includes `view_contacts`, which carries `friends.view`, on 0338's read list; not through `contacts.directory` |
| `publish_shelter_friends` | Reads suppliers, updates 0; wizard offers only **Partner** for a new business |
| `suppliers` + `publish_shelter_friends` | Wizard offers **Partner, Supplier** |

The brief expected `contacts` to stop reading. It does not, for the reason above, and that is 0338's design (looking a
supplier up from the Shelter Friends side), not this change's.

## Not done here

- Not applied to UAT or production: it reaches them with the next release.
- The `addShelterFriend` refusal was not pressed (the type is not offered, so the press cannot be made from the screen);
  it is read from the code.
