# #shdom / #lcalg: second-shelter walk, PARTIAL (read 2026-12-05)

Branch `claude/second-shelter-walk`. Nothing in the app changed. Readings: dev database (`qxkmhwybjggxvsfxsxbd`), `next dev` on :3006 sent the
`test-shelter-2` header (`DEV_SHELTER_ID=d69f66f9-…`), headless Chrome via `playwright-core`, 2026-12-06. Test environment read, not deployed to.

## Step zero
Resolver half built: `worker/shelter.mjs` calls `resolve_shelter_site`; `node --test worker/shelter.test.mjs` passed 6/6 today. Gap still there.

## Why the walk on the second shelter's OWN ADDRESS was not run (established, not suspected)
- `node scripts/deploy.mjs --env test --plan` read: it only re-deploys the same Worker; it attaches nothing. The attach is the product console's
  press (`setShelterHostAttach`), which needs `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`. **Measured 2026-12-05: absent from `.env.local` and the shell**
  (`docs/decisions/2026-11-29-shelter-address-no-deploy.md` records the same: set in no environment). No token, no attach, so no deploy was run.
- `check-deployed-hosts.mjs --env test`: only `test.lannacare.org` and `cooperjaidee-test.lannacare.org` have rows and `/auth/callback` entries.
  A third host also needs its callback in test's Supabase list. Both are Lutan's hands (Cloudflare dashboard token; Supabase/Google settings).

## What WAS driven (dev, `test-shelter-2`)
- Sign-in: `dev-signin.mjs admin --shelter test-shelter-2` loaded into headless Chrome; `/admin/website` opened signed in, title "Test Shelter 2".
- Public home read with that shelter's header: its own name and content.
- Not driven: a saving action, a real upload, the own-content page. Dev has no Worker, so these would prove nothing the earlier dev proofs did not.

## #lcalg: does the logo-set share card need a Drive grant? NO, for the card itself
`share.ts` builds the card's `og:image` from the logo column as a URL (`/api/photos/<id>?w=1200`); it never fetches the bytes. I set
`site_content.logo_drive_file_id` for `test-shelter-2` directly (service role, `0429` column), reloaded `/` and read the meta tags:
- before: `og:image` = `/cooper-jaidee-icon.svg` (product mark), `twitter:card` = `summary`
- set `TESTLOGOFILEID123`: `og:image` = `http://localhost:3006/api/photos/TESTLOGOFILEID123?w=1200`, `summary`
- set back to null: `/cooper-jaidee-icon.svg` again. The column is restored to null.
**Not proved:** that the URL serves an image. That needs a real Drive file, i.e. Drive connected as that shelter's Admin (Lutan's hands, see
`2026-12-05-second-shelter-proof.md`). The set path itself went by service role, not the Admin's `set_shelter_logo` RPC press.

## Found, for the planner
Nothing new in `worker/`. Release note: n/a, a proof with no behaviour change.
