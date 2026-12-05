# #lcalg / #shdom: second-shelter proof, PARTIAL (2026-12-05)

Branch `claude/second-shelter-proof`. Nothing in the app changed. **The driven walk was NOT run; neither item is ticked.**
Measured by reading code and running `scripts/check-deployed-hosts.mjs --env test` (read-only).

## Step zero
Both remainders are still open: no second shelter has been walked on its own address, and no logo has been set through `/admin/website` on a shelter with storage.
What I would prove where: dev = upload/save screens only (no Worker); test = host resolution, sign-in, save, upload, share card.

## Open question 3: can storage be connected without Lutan? NO (established by reading)
`/admin/google/start` (`src/app/admin/google/start/route.ts`) sends the Admin's browser to Google's consent screen and the return lands on
`<shelter's own origin>/admin/google/callback` (`CONNECT_PATH`, `shelter-google-connect-decide.ts:11`). Two things in Google's hands, neither
something a session can do (a Google sign-in and consent, and the OAuth client's redirect list):
1. A real Google account signs in and presses Allow, as the shelter's Admin, in a browser.
2. The `GOOGLE_CONNECT_CLIENT_*` client must list that new address's `/admin/google/callback` as a redirect URI (Google Cloud console, CooperJaidee project).
`connect-shelter-drive.mjs` is the alternative but needs a refresh token minted by that same Google consent, so it does not remove the grant.

## The address is also not something I can stand up
`check-deployed-hosts --env test`: test answers on `test.lannacare.org` and `cooperjaidee-test.lannacare.org` only, both with rows and sign-in callbacks.
A second shelter's own address needs (a) the product console's Cloudflare attach press (a signed-in platform user), (b) a `/auth/callback` entry
in test's Supabase allow-list and Google sign-in client. I did not call the Cloudflare API (brief) and did not change either setting.

## What is Lutan's hands (the whole list)
- Press Attach on a second shelter's host in the product console (test), plus its sign-in callback in Supabase/Google.
- Connect Google Drive as that shelter's Admin and add its callback to the connect client.
After those, the walk (pages, sign-in, save, upload, share card with logo, product mark with none) is a driven `playwright-core` run, still to do.

## Open question 7 (null shelter on a host row)
Answered from code in `2026-12-05-shdom-what-is-left.md`: no header sent, product front door, no rows. Nothing found to contradict it; not walked.

## Slip, for the record
I ran `deploy.mjs --help`; it is not a help flag and began a real `--env test` build, cut off by the pipe mid-build. No upload happened.

Release note: `n/a`, no user-visible change.
