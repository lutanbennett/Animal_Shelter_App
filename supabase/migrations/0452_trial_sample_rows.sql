-- consumer: scripts/trial-sample.mjs, scripts/trial-wipe.mjs, worker/trial-notice.mjs
--
-- #sndpt, second half (docs/decisions/2026-11-29-trial-shelters-wipes.md). Two things:
--
-- 1. trial_sample_rows: the SAMPLE-ROW REGISTRY. One row per row the sample seeder wrote into a trial shelter, as it writes it:
--    (shelter_id, table_name, row_id). Both wipes are this one list read in two directions:
--      * "wipe the sample data"        deletes exactly the listed content rows (the shelter keeps its own records);
--      * "wipe everything but sample"  deletes every content row in that shelter which is NOT listed (the sandpit is reused).
--    The sample set is identified by recorded id and NEVER by name: a trial shelter may rename or edit a sample row.
--    The seeder records EVERY row it writes, not only the top-level ones, because the second direction needs to know that a
--    sample resident's weights and visits are ours too. row_id is text, as in label_sources and translations.
--    Read and written only by the two operator scripts through the Management API. RLS is on with no policy and nothing is
--    granted to anon or authenticated, so no login reaches it; it decides nothing about what anyone may do.
--
-- 2. shelters.trial_notice_sent_for: the trial_ends_at value the seven-day notice last mailed the product administrators about.
--    The notice sends when is_trial and trial_ends_at <= now() and this differs from trial_ends_at, so it sends once per end
--    date, and moving the end date (extending the trial) re-arms it with no other step. It deletes nothing.
--
-- Re-runnable. TO UNDO: drop table public.trial_sample_rows; alter table public.shelters drop column trial_notice_sent_for.

create table if not exists public.trial_sample_rows (
  shelter_id uuid not null references public.shelters(id),
  table_name text not null check (table_name ~ '^[a-z_][a-z0-9_]*$'),
  row_id text not null check (btrim(row_id) <> ''),
  created_at timestamptz not null default now(),
  primary key (shelter_id, table_name, row_id)
);
comment on table public.trial_sample_rows is
  'The sample rows the trial seeder wrote into a trial shelter, by id (#sndpt). Both trial wipes read it: one deletes these rows, the other deletes everything in the shelter but these. Operator scripts only; no login reaches it.';

alter table public.trial_sample_rows enable row level security;
revoke all on public.trial_sample_rows from public, anon, authenticated;
grant select, insert, delete on public.trial_sample_rows to service_role;

alter table public.shelters add column if not exists trial_notice_sent_for timestamptz;
comment on column public.shelters.trial_notice_sent_for is
  'The trial_ends_at the soft-expiry notice last mailed the product administrators about (#sndpt). Moving trial_ends_at re-arms the notice. Decides nothing.';

notify pgrst, 'reload schema';
