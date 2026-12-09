# Matching the old supplier strings to branches (`#slocn`, last two tasks)

2026-12-09, `claude/supplier-location-matching`. No migration.

## What the real strings look like (the counts behind the choice)

Read from the shelter's own purchase history (the 1,134-row purchase file behind `#bcats`; the file stays on Lutan's machine, only
counts are recorded here). `bill_accounts` on dev holds none of them yet, so the counts come from the file, not the database.

- **303 distinct location strings** across 1,134 rows.
- **About 180 shop groups** when grouped by the name before the first comma or bracket (the item's own estimate by hand was about 136,
  so this grouping is conservative: it never merges two shops, it may leave one shop in two groups).
- **51 groups are written more than one way**, which is where picking from a list removes the spelling problem.
- **21 strings carry a branch number** (`branch 00048`, `สาขา 2`, a bare five-digit code); **21 look like a utility** (electricity, water,
  telecoms), which is the shelter's own premises and not a supplier branch.

## The shape chosen: (b), a grouped screen. Not (a), not (c)

- **(b) built:** Bills settings, tab **Match old suppliers**. Unmatched, unarchived accounts are grouped by shop
  (`src/lib/suppliers/match-groups.ts`); each group lists every string in it and offers a branch picker; one press matches the whole
  group. 303 presses become at most about 180, and a group whose strings carry a branch number is pre-selected.
- **(a) not built:** the per-account picker already exists from #2235 and still works; it is the 303-press route.
- **(c) not built as a script.** The suggestion is computed in the page from the same grouping (one branch whose supplier name matches
  and whose code matches the number in the strings; no number and exactly one candidate also suggests it; a contradicting number
  suggests nothing). It only ever pre-selects: nothing is written until a person presses the button.

## What an unmatched row does after this change (the sentence a reader needs)

Nothing changes. An account with no branch keeps its typed text, its label is still that text plus the account number, and the bill
import matches it by that label exactly as before. Matching writes **only** `supplier_location_id`: the typed supplier, the account
number and the premises are untouched, and only accounts that still have no branch are written.

## The import

A matched account's label becomes the branch label (`Supplier, Branch (code)`), so a history file typed with the old text would have
stopped matching the moment an account was matched. The import now also accepts the **kept text** as a second name for the same account
(`ImportAccount.aliases`, built in `import-load.ts`). Both names resolve to the same account id; two accounts with the same kept text
still give `accountMany`. An unmatched account has no alias.

## Keeping premises apart

The action never reads or writes `premises_id`. A utility account keeps its place exactly as it was; a branch is only ever a supplier's
branch. The group screen offers supplier branches only.

## Controls and the activity each asks

| Control | Activity | Where it is read from |
| --- | --- | --- |
| Match old suppliers tab, branch picker, "Match N accounts" | `bills.sites` | `matchAccountsToBranch` asks `can(…, "bills.sites")`, as `saveAccount` does; the page itself opens only for `bills.sites` (`requirePermission`). The write policy on `bill_accounts` is the same activity (0305). |

## Found, not fixed

**A login holding only the `bill_sites` card cannot pick a branch, here or on the Accounts tab from #2235.** The page opens
(`bills.sites`) and `supplier_locations` is readable by `bills.sites` (0510), but `suppliers` is not
(`suppliers_select_perm`, 0338, lists `bills.general`, `bills.utilities`, `maintenance.bills` and others, **not** `bills.sites`). The page
embeds the supplier name, gets null, and drops every branch: the tab then says to add suppliers first. Proven by driving a login holding
exactly `bill_sites` (empty picker) and then `bill_sites,bills` (picker filled). Fix: a migration adding `bills.sites` to
`suppliers_select_perm`. **Not taken here: the batch brief gives nobody migration `0512`.** For the planner to file.

## Left for a person

The ~303 live strings are not matched by this change: that needs the ~136 suppliers and their branches created under Management,
Suppliers, and then a pass through the new tab. The tab is the tool for it.
