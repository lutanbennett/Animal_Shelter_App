-- consumer: src/lib/permissions/catalogue.ts
--
-- #00e3u. reports.finance is read or nothing, as reports.expenses became in 0361: there is no edit on a report, so an Edit
-- level would be one no card grants. 0557 declared it levelled. Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
update permission_activities set kind = 'readonly' where key = 'reports.finance';
select set_config('request.headers', '', true);
