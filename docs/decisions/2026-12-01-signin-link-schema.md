# The emailed sign-in link joins the shelter's sign-in choice, never as its only door (#39ov2, schema half)

Date: 2026-12-01. Stream `signin-link-build`, schema PR first as `CLAUDE.md` requires. The app half and the full reasoning
are in `docs/decisions/2026-12-01-signin-link-build.md` on the feature branch.

`0461` widens `shelters_sign_in_providers_check` (0455) in two ways:

1. `'email'` is a name the column may hold, beside `google` and `azure`, so a shelter turns the emailed link on and off on the
   same Settings → Sign-in buttons screen as Microsoft.
2. **A non-null choice must hold at least one of `google` / `azure`.** The emailed link depends on a mail relay (custom SMTP,
   set per environment in the Supabase dashboard) that neither this column nor the app can see. `{email}` alone would leave a
   shelter with no way in the day the relay stopped, or on an environment where it was never set up. The app applies the same
   floor; this one cannot be bypassed.

**NULL keeps its meaning (every OAuth provider the environment offers) and does NOT switch the link on.** It is opt-in,
because whether mail actually arrives is not something the app can read.

Every row 0455 admitted is non-empty and names only `google`/`azure`, so every existing row passes the new check: no data
migration. Proven on dev with `supabase/harness/shelter_sign_in_email_link.sql` (6 of 6: two mixed choices and null accepted;
`{email}`, `{}` and an unknown name refused).
