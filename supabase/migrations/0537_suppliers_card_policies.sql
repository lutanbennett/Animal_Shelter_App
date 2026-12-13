-- consumer: none
-- Backlog item #sdcrd t2 and t3: the Suppliers card (suppliers.directory) can read and change suppliers again, and can read the
-- kinds of bill its kinds picker needs. Decision file: docs/decisions/2026-12-13-suppliers-card-policies.md; the measurement it acts
-- on: docs/decisions/2026-12-13-suppliers-card-policies-measured.md.
--
-- CAUSE: 0369 (merch shop) rewrote suppliers_select_perm and suppliers_update_perm from 0335's text, not 0338's, so it dropped
-- suppliers.directory from both and put contacts.directory back. A login holding exactly the suppliers card read no supplier, got 404
-- on a supplier page, and Add supplier was refused (the insert passed; reading the returned row did not).
--
-- suppliers_select_perm: 0338's list, plus merch.manage at read (the shop pages name a supplier, 0369) and bills.all (the bills review
-- form's supplier picker, src/lib/bills/form-options.ts, is loaded behind bills.all). contacts.directory comes off: 0338 removed it on
-- purpose and no contacts screen reads suppliers.
-- suppliers_update_perm: suppliers.directory only, as 0338. contacts.directory and merch.manage come off: no contacts or shop code
-- writes suppliers, and a policy cannot limit columns, so leaving merch.manage on would let the shop card rewrite any supplier.
-- bill_kinds_select_perm: 0305's list, plus suppliers.directory at read (the supplier kinds picker and filter, src/lib/suppliers/kinds.ts)
-- and bills.all (the same review form reads the kinds).
-- suppliers_insert_perm is right (suppliers.directory, 0338) and is not touched. Per-shelter restrictive policies are not touched.
--
-- Every policy resolves through has_permission(); Admin passes through it (roles.is_admin, 0277). No new card, no new activity.
-- Re-runnable. To undo: re-run the three create policy statements from 0369 (suppliers) and 0305 (bill_kinds).

drop policy if exists suppliers_select_perm on public.suppliers;
create policy suppliers_select_perm on public.suppliers for select to authenticated
  using (
    (select has_permission('suppliers.directory', 'read'))
    or (select has_permission('stock.delivery'))
    or (select has_permission('stock.purchasing'))
    or (select has_permission('bills.general'))
    or (select has_permission('bills.utilities'))
    or (select has_permission('bills.all'))
    or (select has_permission('maintenance.bills'))
    or (select has_permission('friends.manage'))
    or (select has_permission('friends.view'))
    or (select has_permission('merch.manage', 'read'))
  );

drop policy if exists suppliers_update_perm on public.suppliers;
create policy suppliers_update_perm on public.suppliers for update to authenticated
  using ((select has_permission('suppliers.directory')))
  with check ((select has_permission('suppliers.directory')));

drop policy if exists bill_kinds_select_perm on public.bill_kinds;
create policy bill_kinds_select_perm on public.bill_kinds for select to authenticated
  using (
    (select has_permission('stock.delivery')) or (select has_permission('medical.visits'))
    or (select has_permission('maintenance.bills')) or (select has_permission('bills.utilities'))
    or (select has_permission('bills.general')) or (select has_permission('bills.sites'))
    or (select has_permission('bills.all'))
    or (select has_permission('suppliers.directory', 'read'))
  );
