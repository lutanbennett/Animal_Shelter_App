-- consumer: none
-- Intended reader (the app half of #39ov2, branch claude/signin-link-build): src/lib/auth/sign-in-providers.ts (shelterChoice) and
-- src/app/admin/sign-in-buttons/actions.ts. Spec: docs/decisions/2026-12-01-signin-link-schema.md.
--
-- #39ov2 SCHEMA HALF: a shelter may add 'email' (an emailed sign-in link) to its sign-in choice (shelters.sign_in_providers, 0455).
-- Still A PRESENTATION SETTING ONLY: it decides which ways in the login page offers. Which way a person signed in is not a permission.
--
-- What changes in the check, and why:
--   * 'email' becomes a name the column may hold, beside 'google' and 'azure'.
--   * NEW: a non-null choice must hold at least one of 'google' / 'azure'. An emailed link depends on a mail relay this column cannot
--     see (custom SMTP is set in the Supabase dashboard, per environment), so it must never be a shelter's only door: '{email}' alone
--     would lock the shelter out the day the relay stops. The app applies the same floor (offeredFor); this one cannot be bypassed.
--     Every row the 0455 check admitted is non-empty and names only google/azure, so every existing row already passes.
--   * NULL keeps its meaning, "every OAuth provider the environment offers"; it does NOT switch the emailed link on. The link is
--     opt-in, because whether mail actually arrives is not something the app can read.
--
-- TO UNDO: re-run the 0455 constraint statement (after removing 'email' from any row). Re-runnable.

alter table shelters drop constraint if exists shelters_sign_in_providers_check;
alter table shelters add constraint shelters_sign_in_providers_check check (
  sign_in_providers is null
  or (
    cardinality(sign_in_providers) >= 1
    and array_position(sign_in_providers, null) is null
    and sign_in_providers <@ array['google', 'azure', 'email']::text[]
    and sign_in_providers && array['google', 'azure']::text[]
  )
);

comment on column shelters.sign_in_providers is
  'Which sign-in ways this shelter''s login page offers (#prvpk, #39ov2). NULL = every OAuth provider the environment offers, emailed '
  'link off (never "none"). Names only google/azure/email, never empty, always at least one of google/azure '
  '(shelters_sign_in_providers_check), so the emailed link is never the only door. Presentation only, not a permission.';
