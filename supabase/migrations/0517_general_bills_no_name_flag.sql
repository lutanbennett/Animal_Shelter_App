-- consumer: none
-- SCHEMA half of backlog item #bbase task 2: a flag saying "this receipt carries no supplier name", so an empty supplier
-- (general_bills.account_id null) can mean two different things. Specification for the app half:
-- docs/decisions/2026-12-11-bills-no-name-flag.md.
--
-- NOTHING READS THIS YET (src/ is the app half's). Additive and re-runnable: one column, default false, no policy or grant change
-- (the table's existing column-agnostic policies and grants already cover it).
alter table general_bills
  add column if not exists no_name_on_receipt boolean not null default false;

comment on column general_bills.no_name_on_receipt is
  'true = someone looked at the receipt and it genuinely carries no supplier name. false with account_id null = nobody has named it yet.';
