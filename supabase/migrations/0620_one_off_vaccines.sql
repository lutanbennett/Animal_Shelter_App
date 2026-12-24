-- consumer: src/app/admin/immunization-types/actions.ts, src/app/immunizations/new/ImmunizationForm.tsx, src/lib/immunizations/record.ts, src/app/management/health-schedule/page.tsx, src/app/management/medications/VaccineStockSection.tsx
-- A one-off vaccine has no repeat interval: interval_months NULL means given once, never due again.
-- 0213 set NOT NULL, but the create form says the interval is optional, so a one-off could not be saved.
-- Views (immunization_next_due, health schedule) already treat a null interval as never due (0491, 0593, 0600).
-- interval_months_positive (0007/0213) already allows null and is kept for non-null values.
alter table immunization_types alter column interval_months drop not null;

comment on column immunization_types.interval_months is
  'Months between doses (e.g. 24 for Rabies, 3 for Heartworm). NULL = a one-off vaccine, never due again (0620).';
