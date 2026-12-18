# A read-only script that says who owns each account (#acctm t2)

`scripts/check-account-owners.mjs` prints one line per resource: its owner, or `NOT READABLE: <why>`. It reads only; it
changes no account, grant or secret and prints no secret. Exit 0 always. Output is private (emails, org names): terminal only.

**Why:** the owner facts lived only in `docs/account-move-runbook.md`, so a stream was briefed from prose on 2026-12-07 and
had to refuse. Now the answer can be re-asked.

**Run it from the main checkout.** The production and UAT values files (`.env.deploy.*`) are gitignored and exist only
there; from a worktree those lines say NOT READABLE and name the file.

**What can and cannot be answered (measured 2026-12-18):**
- GitHub repo owner: answered (`gh repo view`).
- Supabase dev and production: answered to organisation name; UAT answered to an organisation id only (its token is the
  second account's). Owner emails are not returned by the members endpoint with these tokens.
- Cloudflare: the account name, from the deploy token. The `lanna-care` tunnel is not readable (the token has no tunnel
  scope); it lives in that same account per the runbook.
- Resend: not readable. Its API names no owning login.
- Google Cloud: not readable. `gcloud` is not installed and no repo token can read project ownership.
