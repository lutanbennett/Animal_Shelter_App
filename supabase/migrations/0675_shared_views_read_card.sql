-- consumer: src/app/management/explorer/page.tsx
--
-- #svwrd t1: 0618 let ANY signed-in login, even one holding no card, read a shelter's shared saved views. A shared view row carries a
-- name somebody typed and the chart's settings (subject, measure, grouping, filters, dates), so it now asks the card of the view's SUBJECT,
-- the same card explorer_base() asks for the figures (0650). A login holding reports.explorer_share also reads them all: that card renames
-- and deletes shared views, which needs the row to be readable. A subject not listed here is readable only by that card, so a new subject
-- must be added here as well as in explorer_base(). A login's own personal views need no card, as before. Re-runnable.
-- Down: recreate the 0618 select policy.

drop policy if exists saved_dashboard_views_select on public.saved_dashboard_views;
create policy saved_dashboard_views_select on public.saved_dashboard_views for select to authenticated
  using (
    (scope = 'personal' and owner_id = (select auth.uid()))
    or (scope = 'shelter' and (
      (select has_permission('reports.explorer_share'))
      or case definition ->> 'subject'
        when 'expenses' then (select has_permission('reports.expenses', 'read'))
        when 'residents' then (select has_permission('resident.record', 'read'))
        when 'clinic_visits' then (select has_permission('medical.visits', 'read'))
        when 'blood_tests' then (select has_permission('medical.blood_tests', 'read'))
        when 'deliveries' then (select has_permission('stock.delivery', 'read'))
        when 'donations' then (select has_permission('donation.receipt'))
        when 'prescriptions' then (select has_permission('medical.prescriptions', 'read'))
        when 'placements' then (select has_permission('resident.record', 'read'))
        when 'suppliers' then (select has_permission('bills.all'))
        when 'vaccinations' then (select has_permission('medical.immunizations', 'read'))
        when 'utilities' then (select has_permission('bills.all'))
        when 'repayments' then (select has_permission('bills.reimburse'))
        when 'procedures' then (select has_permission('medical.procedures', 'read'))
        when 'hospital_stays' then (select has_permission('resident.record', 'read'))
        when 'weighings' then (select has_permission('medical.weight', 'read'))
        when 'maintenance_jobs' then (select has_permission('maintenance.jobs', 'read'))
        when 'shop_orders' then (select has_permission('merch.manage', 'read'))
        when 'animal_reports' then (select has_permission('animal_report.manage', 'read'))
        else false
      end
    ))
  );
