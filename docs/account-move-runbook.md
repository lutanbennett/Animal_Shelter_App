# Moving the estate to `cooperjaidee09`: the runbook (`#acctm`, 2026-12-06)

Lutan decided on 2026-12-05 to move every account and does the presses himself on 2026-12-06. This file is the order of work
and the screens. **No values are written here** (the repository is public): account ids, tunnel ids and tokens go in his
Desktop notes, never in this file.

**Read this first: there are two ways to "move" each service, and the first is much safer.**

- **Path 1, add and step down (no outage).** Invite `cooperjaidee09` as an owner of the account that exists, rename the account
  so it no longer carries the personal address, check `cooperjaidee09` can do everything, then remove the personal login. Nothing
  is redeployed, no hostname changes. Fits Cloudflare, Supabase and Resend. Not GitHub (step 2 is a real transfer).
- **Path 2, true move (outage, new ids).** Only needed if `cooperjaidee09` must hold a separate, brand-new account. For
  Cloudflare this means redeploying all three Workers, rebuilding every route and the tunnel, and new tokens.

**Recommendation: Path 1 for Cloudflare, Supabase and Resend; a repository transfer for GitHub.** It reaches the goal (the
personal login stops being the only way in) in one session with no outage. Where a step says "Path 2 only", skip it unless he
chooses a brand-new account. Before each Path 1 invite he should read on the screen that the role offered is a full
administrator (Cloudflare), Owner (Supabase) or admin (Resend); Resend's team invite may need a paid plan, which is a cost
decision, so stop there and ask.

## Rules for the day

- **Do not move anything during a release.** Check `gh pr list` and `docs/releases/` first; nothing may be mid-deploy.
- **No Resend or Cloudflare change while a sending domain is mid-verification** (Resend's domain page must say verified).
- **One service at a time; prove it works before the next.** Each step ends with a proof and a way back.
- **Do not turn off two-step verification or passkeys on any account to make a move easier.**
- **Never remove the personal login from a service until `cooperjaidee09` has been seen doing the job there.**
- **Production sign-in is Google only.** Never open or change the Google provider in any Supabase project. No step below needs to.

## Step 0. DONE 2026-12-06: the two reads (kept for the record)

**Result:** Supabase dev and production belong to `lutan.bennett2`, UAT to `lutan.bennett1`. In Cloudflare one account (`lutan.bennett2`) holds all three zones, all three Workers and the tunnel, so Path 1 covers everything in one invite. The tunnel is named `lanna-care`; `pi-tunnel-lannacare` is the name of a token, not the tunnel.

1. **Supabase, dev and production owner.** supabase.com, signed in as each of his Supabase logins in turn. Open the
   organisation switcher (top left) and the project list. Write down which login lists the production project and the dev
   project. (UAT is already known: the second account.)
2. **Pi tunnel owner.** Cloudflare dashboard, **Zero Trust, Networks, Tunnels**. Find `lanna-care` and read the account
   name at the top left. Then **Account home**: read which zones are listed (expected `lannacare.org`, `lannacareforanimals.org`,
   `cooperjaidee.org`). If any zone sits in a different Cloudflare account, say so before going on.
3. Tell Claude the answers. Claude records them in `docs/google-cloud-inventory.md` section 0 and adjusts the steps.

## Step 1. Make `cooperjaidee09` safe to receive things

1. Sign in to `cooperjaidee09`. Confirm **two-step verification or a passkey** is on, and that recovery is something other
   than the personal login alone.
2. Keep the recovery codes in two places, not one machine.
3. **Proof:** he can sign in on a clean browser profile without the personal login's help.

## Step 2. GitHub (the only real transfer)

Why first: it is one press and a red CI afterwards is easy to read.

1. Repository **Settings**, bottom of the page, **Danger Zone, Transfer ownership**. New owner: the `cooperjaidee09` login, or
   an organisation it owns. **An organisation is the better home** for a project other people are meant to rely on; create it
   under `cooperjaidee09` first. He types the repository name to confirm.
2. **Actions secrets do not transfer.** Re-add the six by name: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_ACCESS_TOKEN_PROD`,
   `SUPABASE_CANARY_TOKEN`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `TEST_SUPABASE_SERVICE_ROLE_KEY`. Values come from his
   password manager and `.env.deploy.*`, never from chat.
3. Claude updates the git remote in every worktree afterwards (the old address redirects, so nothing breaks at once). **`gh` must
   be signed in as an account that can act on the new owner, or `gh pr create` and merge are refused.**
4. Re-read branch protection and the required checks on the new owner's settings page.
5. **Proof:** a trivial docs-only PR runs every check green. **Way back:** transfer it back.
6. Claude greps `README.md`, `docs/` and release-note links for the old path and fixes them after the proof.

## Step 3. Resend (Path 1)

1. resend.com, **Settings, Team**: invite `cooperjaidee09` as admin or owner. Accept from that login.
2. Rename the team if it carries the personal address.
3. **Proof:** as `cooperjaidee09`, both domains (`lannacare.org`, `cooperjaidee.org`) read **verified** and the API key list is
   visible. Send nothing new.
4. Remove the personal login only at step 7.
5. **Path 2 only:** a brand-new team means re-verifying both domains (new DNS records) and new keys in every Supabase project's
   SMTP settings and the Worker. Not recommended.

## Step 4. Supabase (Path 1)

Do each organisation: the one holding dev and production, and the second account's one holding UAT.

1. supabase.com, the organisation, **Team**: invite `cooperjaidee09` as **Owner**. Accept from that login.
2. Rename the organisation if it carries the personal address.
3. **Proof:** as `cooperjaidee09`, every project in that organisation is listed and **Settings, General** opens. Do not open
   Authentication, Providers.
4. **Access tokens belong to a login.** `SUPABASE_ACCESS_TOKEN` and `SUPABASE_ACCESS_TOKEN_PROD` stop working if the login that
   made them is removed. Before step 7: create a replacement as `cooperjaidee09` (name it, and record the name), put it in the
   three `.env.deploy.*` files and the matching GitHub secrets, then Claude runs the migration status command for dev, UAT and
   production to prove each token reads.
5. **Path 2 only (a project transfer to another organisation):** not needed, and the free plan may refuse it where the
   destination already holds two projects. Do not attempt without reading the page.

## Step 5. Cloudflare (Path 1)

1. dash.cloudflare.com, **Manage Account, Members**: invite `cooperjaidee09` with the **Super Administrator** role. Accept it.
2. **Rename the account** (Account home, the account's menu) so it no longer carries the personal address.
3. **Proof:** as `cooperjaidee09`, the three zones, the three Workers (`lanna-animal-care`, `lanna-animal-care-test`,
   `lanna-animal-care-uat`), Zero Trust and Email Routing are all visible.
4. **Tokens belong to a login too.** `CLOUDFLARE_API_TOKEN` (named `Lanna deploy`) and the UAT host-attach token were made by the
   personal login. The Pi's tunnel signs in with a credentials file, not a token, so the Pi is not affected. Before step 7:
   create a replacement deploy token as `cooperjaidee09`, update the three `.env.deploy.*` files and the Pi's copy, then Claude
   proves it by a test-environment plan run (a plan, not a deploy). A production deploy stays his.
5. **Path 2 only (a brand-new Cloudflare account) is a planned outage.** Order if he ever wants it: new account and tokens
   first; redeploy test, then UAT, then production under the new account id; recreate the tunnel there and swap the credentials
   file on the Pi (Claude hands him a script at that moment: the Pi's passwordless sudo covers only four commands); rebuild the
   WAF rule on the Pi hostname, Email Routing and its destination addresses, and the `send_email` senders; move the three zones
   last. Not on the same day as anything else, and not during a release.

## Step 6. Google (one read, no move)

The `cooperjaidee` Cloud project and its three clients already belong to the `CooperJaidee` Google account.
`lanna-care-dev` (Drive storage and every Supabase project's staff sign-in) belongs to the shelter's Google account.
**Do not move it:** production sign-in lives there and a wrong move locks all staff out. If he wants a second owner: Cloud
console, **IAM**, add `cooperjaidee09` as Owner of that project only. Also read which email owns the `cooperjaidee` project
(`docs/google-cloud-inventory.md` section 4 still lists it as unknown).

## Renaming `Lannacare` things to `cooperjaidee` as part of the move (Lutan, 2026-12-06)

**Rule: rename the platform's own things; never the shelter's.** `lannacareforanimals.org`, `lannacare.org` and the Lanna shelter's own name and branding stay: they belong to the shelter, not the platform.

**Safe, display names only, nothing breaks (do these during the move):**

- the GitHub repository name (old address redirects) and the organisation name;
- the Cloudflare account name, the Supabase organisation name and project display names (the project reference does not change), the Resend team name;
- the tunnel's name (`lanna-care`) and the token names, **only if** nothing in the repo or on the Pi reads them by name: Claude greps first;
- worktree folder names and the repo's own docs wording, afterwards, by Claude.

**NOT safe, do not rename in place (each is an identity, not a label):**

- **Worker names** (`lanna-animal-care`, `-test`, `-uat`): the name is the Worker. A new name is a new Worker, so its routes, secrets, cron and bindings are rebuilt, and `deploy.mjs`, `wrangler.jsonc` and the allow rules all name them. This is its own planned change, never the same day as the account moves, never during a release.
- **Hostnames** such as `pi.lannacare.org`, `test-pi`, `uat-pi`, `test.lannacare.org`, `uat.lannacare.org`: they are in `wrangler.jsonc`, the tunnel routes, Google redirect URIs, Supabase redirect lists and `shelter_hosts`. The platform already has the `cooperjaidee-test` and `cooperjaidee-uat` addresses (`docs/decisions/2026-11-14-cooperjaidee-hostnames.md`); moving the rest is a separate item.
- **Supabase project references and Google client names or redirects**: never touched (production sign-in).

Claude files the Worker and hostname renames as their own backlog item; they are not part of tomorrow.

## Step 7. Close-out

1. Remove the personal login from each service, **least risky first**: Resend, GitHub, Supabase, Cloudflare. Only after that
   service's proof and token replacement.
2. Claude updates `docs/google-cloud-inventory.md` section 0, ticks `#acctm`, and writes the decision file. Values stay on his
   Desktop.
3. Claude runs `node scripts/check-production.mjs` and `node scripts/check-google-identity.mjs`, and he signs in once on
   production. Staff sign-in must still work.
4. If he wants a safety margin, leave the personal login as a recovery contact for a week and say so in the decision file.

## What can go wrong, and the way back

| Failure | Cause | Way back |
|---|---|---|
| CI red after the repository moves | six secrets not re-added | add them; nothing else is wrong |
| `gh pr create` refused | `gh` signed in as the old account | sign `gh` in as the new owner |
| Deploy fails after removing the old login | a token made by that login stopped working | create the token as `cooperjaidee09`, update the env files |
| Mail stops | the Resend team change removed a key or domain | re-add the login to the team; re-read domain status |
| Staff cannot sign in | the Google provider was touched in Supabase | restore the previous client id and secret from his notes |
| Site down after a Path 2 attempt | Workers or routes not rebuilt | keep the old account until the new one answers |
