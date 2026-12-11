# A bill account keyed to another kind stays pickable in the Bills inbox (#bkmak)

**Fault:** `accountChoices` in `src/app/bills/BillsInbox.tsx` dropped any account whose `kind_id` was set and was not the kind being filed, so e.g. a Food-keyed Makro account was silently absent on a Cleaning products bill. No message, nothing to click.

**Shape chosen: keep it visible, with its kind beside it.** Accounts matching the kind (or with no kind) list first as before; accounts keyed to another kind follow under an `optgroup` "Set up for another kind of bill", each labelled `Supplier (Kind)`. Why not a "some are hidden" notice: it still makes the person leave the screen to file against a supplier they can see in Management, and one supplier genuinely sold under two kinds (Makro) is the case he raised. A blank `kind_id` still means "everywhere" and is unchanged, and the matching list is exactly what it was; the other-kind accounts are additive, so the narrowing he asked for is now a grouping, not a hiding.

**Not changed:** no migration, `kind_id` untouched, the server action and its checks untouched (hiding was never the security).

**Found, not fixed:** `src/app/bills/utilities/UtilityForm.tsx:45` narrows its account list the same way (utility kinds). There an account keyed to a different utility type is plausibly correct to hide, and that screen is outside this item; left for the planner to decide.

**Proof (driven, dev DB):** account keyed to Food; card filed as Cleaning products. The select showed `ZZ Proof Makro (Food)` under the new group; pressing Save details and reading the row back gave `kind_id` = Cleaning products and `account_id` = that account.
