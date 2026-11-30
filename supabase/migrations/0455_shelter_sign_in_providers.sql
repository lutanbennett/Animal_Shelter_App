-- consumer: none
-- Intended reader (the app half of #prvpk, not yet built): src/lib/auth/offered-providers.ts, through createAdminClient({ shelterId })
-- as src/lib/shelter-settings.ts reads every other shelters column. Spec: docs/decisions/2026-11-30-shelter-sign-in-providers-schema.md.
--
-- #prvpk SCHEMA HALF: a shelter chooses which sign-in buttons its own login page shows (Google, Microsoft, or both).
-- A PRESENTATION SETTING ONLY. It hides a button; it never grants or denies anything, and which provider a person signed in with
-- is not a permission (src/lib/auth/sign-in-providers.ts). It must not grow into anything else.
--
-- Columns, not a key/value table, as 0398 decided for the same reasons: shelters keeps 0392's policies and no login can read or
-- write it (0382), so a second mechanism for a shelter's settings would be one more thing to keep in step.
-- THIS FILE ADDS NO shelter_id TO ANY TABLE and creates no table, so 0392's policy loop need not re-run.
--
-- THE RISK THIS SHAPE EXISTS FOR: A SHELTER CAN LOCK ITSELF OUT. The login page is for signed-out people and the screen that
-- changes this is behind the login, so hiding the provider the shelter's people use leaves nobody able to get in to put it back.
--
--   * NULL MEANS "OFFER EVERY PROVIDER THE ENVIRONMENT OFFERS", NEVER "OFFER NOTHING". Added empty, so every existing shelter keeps
--     today's buttons with no data migration and no deploy ordering. A reader that treats null as "hide all" takes the only door
--     away from every shelter at once.
--   * AN EMPTY CHOICE IS REFUSED HERE, not only on a screen: '{}' is not a value this column can hold, and neither is a null
--     element. A screen's guard is a courtesy; this one cannot be bypassed.
--   * ONLY NAMES IN THE ALLOW-LIST (src/lib/auth/sign-in-providers.ts, SIGN_IN_PROVIDERS: google, azure). Constrained rather than
--     left open, because an open column would let '{gogle}' pass the "at least one" rule while naming nothing real. Adding a provider
--     is already a code change to SIGN_IN_PROVIDERS; widening this check is one more line in that same change.
--   The reader still INTERSECTS with what the environment offers: a shelter may hide a provider the project has on, and can never
--   show one the project has off. If the intersection is empty, Google is offered (the floor #othsg built).
--
-- TO UNDO: alter table shelters drop constraint if exists shelters_sign_in_providers_check;
--          alter table shelters drop column if exists sign_in_providers. Re-runnable.

alter table shelters add column if not exists sign_in_providers text[];

alter table shelters drop constraint if exists shelters_sign_in_providers_check;
alter table shelters add constraint shelters_sign_in_providers_check check (
  sign_in_providers is null
  or (
    cardinality(sign_in_providers) >= 1
    and array_position(sign_in_providers, null) is null
    and sign_in_providers <@ array['google', 'azure']::text[]
  )
);

comment on column shelters.sign_in_providers is
  'Which sign-in buttons this shelter''s login page shows (#prvpk). NULL = every provider the environment offers (never "none"). '
  'Never empty, never a name outside google/azure (shelters_sign_in_providers_check). Read by intersecting with the environment: '
  'it can hide a provider the project has on, never show one it has off; an empty intersection offers Google. Presentation only, not a permission.';
