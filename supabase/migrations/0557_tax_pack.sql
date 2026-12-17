-- consumer: src/app/management/tax-pack/page.tsx, src/app/management/tax-pack/export/route.ts, src/lib/permissions/cards.ts
--
-- THE ACCOUNTANT'S TAX PACK (#00e3u, Lutan 2026-12-17, option a): expenses by type for a chosen period with every receipt linked,
-- beside the list of donation receipts issued in the same period. docs/decisions/2026-12-17-tax-pack.md is the paper.
--
--   1. reports.finance, read or nothing (kind readonly, as reports.expenses since 0361), beside reports.expenses and reports.cashflow. donation.receipt stays yes/no:
--      it ISSUES a receipt, so an accountant must not hold it.
--   2. the card tax_pack: reports.finance and reports.expenses at read (the expense functions and the bill photos already ask that one),
--      in the Finances and reports feature. Given to no one.
--   3. donation_receipts is readable to a holder of reports.finance. Writing is unchanged, and the donations tables stay closed to it.
--
-- Re-runnable. TO UNDO: restore the policy from 0168, delete the card_grants and card_features rows and the activity.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('reports.finance', 'readonly', 'management', 110)
on conflict (key) do update set kind = excluded.kind, area = excluded.area;

insert into card_grants (card, activity, level)
values ('tax_pack', 'reports.finance', 1), ('tax_pack', 'reports.expenses', 1)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'tax_pack', f.id from features f where f.key = 'finances_and_reports'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

drop policy if exists donation_receipts_read_perm on donation_receipts;
create policy donation_receipts_read_perm on donation_receipts for select to authenticated
  using ((select has_permission('donation.receipt')) or (select has_permission('reports.finance', 'read')));

notify pgrst, 'reload schema';
