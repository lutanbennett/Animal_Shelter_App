# The authenticator set-up window opens on `roles.is_admin`, not the role's name (#2stnm)

**2026-12-13.** A new or re-roled Admin's first authenticator set-up window opened only when the role's key was `admin`. A shelter may rename its Admin role, and the window then never opened, with no message.

- **Now** `givableRole()` carries `is_admin`, and both window paths ask it: `createUser` (through `newLoginSetupWindow()` in `src/lib/auth/setup-window.ts`, import-free so a unit test can load it) and `openSetupForNewAdmin`. Nothing about who may press anything changed.
- **Additional-role refusal** (`addExtraRole`) had the same fault and now asks the flag, matching the database trigger (`0443`).
- **Left on the key:** `public_viewer`, in the same line. It has no flag, and `0443` keeps it by key on purpose.
- **The stuck page (t3) already explained itself** (since `af98a1438`, 2026-10-01): it said another admin had to press Allow set-up. The sentence now also says that no authenticator has been set up and that the administrator is this shelter's, in English and Thai.
- **Found, not fixed:** `removeExtraRole` falls back to looking a role up by key without a shelter filter, and deletes by role id without one. Keys are per shelter since `0387`, so the fallback can find another shelter's role.

**Proof (dev, 2026-12-13, shelter `trial-wipe-proof`, headless Chrome):** its Admin role was keyed `dev_signin_admin_3009_sb290c4`. An Admin with no factor and no window saw the new sentence at `/admin/security`. The same Admin at aal2 created a login through the form; `app_metadata.two_step_setup_until` read back as three days ahead. The login and the throwaway role were removed. The Thai was not read on screen.
