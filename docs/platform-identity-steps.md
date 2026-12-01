# Platform sign-in: Lutan's steps (#plsso)

Two things about the product console's sign-in are yours. **Everything else is done**: the code, and the
sign-in default address in all three environments.

> **Read this first.**
> **Google sign-in is the only way anyone gets into production. Nobody has a password.**
> A wrong change to the sign-in settings locks the whole shelter out.
> **In Supabase, never touch Authentication → Sign In / Providers → Google**: not the Client ID, not the
> Client Secret (it cannot be read back, so it cannot be put back), not the on/off switch.
> **Never paste a secret, token or client ID into a chat, a commit or a PR.**

## 1. Production's Site URL: DONE 2026-11-26, nothing to do

You changed it; it was read back live on 2026-12-01 as `https://cooperjaidee.org`.

Only if it ever has to be put back:

1. Supabase dashboard → the **production** project (`dbkodyyxxhtygxcxmfcu`) → **Authentication** → **URL Configuration**.
2. The **Site URL** field only. Today: `https://cooperjaidee.org`. Old value: `https://lannacareforanimals.org`.
3. Change that one field and press **Save**. Do not touch the **Redirect URLs** list below it.
4. Ask Claude to run `node scripts/check-deployed-hosts.mjs --env production` and read back the `site_url` line.

## 2. Look (only look) at the Google redirect list

Google Cloud Console → project **cooperjaidee** → **APIs & Services** → **Credentials** → the OAuth web client
→ **Authorized redirect URIs**. Tell Claude how many there are and whether
`https://cooperjaidee.org/admin/google/callback` is one of them. **Change nothing on that page.**

## 3. The UAT rehearsal: a session with Claude

Proves the console keeps working if a shelter's address is gone. On UAT, never production.

1. Before: Claude runs `node scripts/check-deployed-hosts.mjs --env uat` and confirms two addresses,
   `uat.lannacare.org` and `cooperjaidee-uat.lannacare.org`.
2. Make the shelter address unreachable: Cloudflare → the `lannacare.org` zone → Workers → the UAT Worker →
   Domains & Routes → remove **`uat.lannacare.org` only**. Not `cooperjaidee-uat`, and nothing in the production zones.
3. On `https://cooperjaidee-uat.lannacare.org`: sign in with Google, do the authenticator step, open the console
   and make one save. Every address you see should say `cooperjaidee-uat`.
4. Put it back: Claude redeploys UAT (`node scripts/deploy.mjs --env uat`, which recreates the address), then
   re-runs step 1's check.
