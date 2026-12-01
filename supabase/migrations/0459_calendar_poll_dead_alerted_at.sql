-- consumer: src/lib/clinics/calendar-poll.ts, scripts/lib/readonly-checks.mjs
--
-- #9mln7, schema half. A calendar connection whose Google sign-in died on 19 November kept failing (or stopped being polled) with nobody
-- told, because the calendar path, unlike Drive (#pjmal, shelter_drive_credentials.dead_alerted_at, 0404), never mails anyone.
-- The app half mails a shelter's Admins once when the poll's Google sign-in stops refreshing, and once when it works again; this column
-- is its "already told them" stamp, as dead_alerted_at is for Drive.
--
-- WHY ON calendar_sync_state AND NOT shelter_calendar_credentials (which has an unused dead_alerted_at of its own, 0409): the shelter on
-- the environment's calendar (the fallback shelter) has NO credentials row, and that is exactly the connection that was dead on test on
-- 2026-12-01. The poll's own row exists for every calendar it polls, environment or connected, so one stamp covers both.
--
-- Additive and nullable; nothing reads it until the app half ships. Not public, no view changes. Service role only, as the table (0232).
-- Re-runnable. TO UNDO: alter table public.calendar_sync_state drop column if exists dead_alerted_at;

alter table public.calendar_sync_state add column if not exists dead_alerted_at timestamptz;

comment on column public.calendar_sync_state.dead_alerted_at is
  'When this calendar''s Admins were mailed that its Google sign-in stopped refreshing; null once it works again and they were told (0459, #9mln7).';
