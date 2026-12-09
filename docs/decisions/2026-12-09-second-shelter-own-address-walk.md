# #shdom: a second shelter driven on its own address, on test (2026-12-09)

Branch `claude/second-shelter-own-address`. No app code changed. Test environment (Worker `lanna-animal-care-test`, Supabase `qxkmhwybjggxvsfxsxbd`).

## Step zero
`worker/shelter.mjs` + `resolve_shelter_site` already map host to shelter; `docs/decisions/2026-12-05-second-shelter-walk.md` said the walk was not run. Gap was the attach, the deploy and the proof.

## What was done, in order
1. Signed in with `dev-signin.mjs admin --product-admin --aal2` (guard allows the dev/test project only), through headless Chrome on a `next dev` :3005 given `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the main checkout's `.env.deploy.test` (names only read; values never printed).
2. `/platform` > Test Shelter 2 > Website tab > **Attach now** on `test-shelter-2.cooperjaidee-test.lannacare.org`. The panel answered "is attached. Cloudflare is making its certificate"; before any deploy, DNS did not yet answer.
3. `node scripts/deploy.mjs --env test --plan` then the real run (exit 0): `--domain` re-asserted both flagged hosts, and wrangler listed `test-shelter-2.cooperjaidee-test.lannacare.org (custom domain)` among the triggers. Version `551d9492-d323-4a6a-b4db-15928575598e`.
4. Host answers: `/` 200, `/login` 200, `/api/shelter-ping` returns `{"shelter":"d69f66f9-0cc0-4d2b-a3b2-f80fdca7ff57"}` (test-shelter-2's id), page title "Test Shelter 2".
5. **Driven walk on that host** (playwright-core, cookies loaded by `driven-session.mjs` with `--shelter test-shelter-2`): signed in (header shows the dev-signin admin), opened `/admin/website`, Contact & settings, wrote `visiting_hours`, pressed Save changes, reloaded: **read back equal to what was written.** Public `/contact` did not show it: public text waits for approval, expected.

## Deliverable 7: is the attach a deploy or an API call? ESTABLISHED
**The attach is one API call, made by the console press (`attachDomain`, `PUT /accounts/{id}/workers/domains`), no deploy.** Evidence: the press returned "is attached" and flagged the row before any deploy ran. A deploy is only needed to keep it: `wrangler deploy` reconciles custom domains and deletes ones absent from its list, which is why the press also sets `attach_to_worker` and `deploy.mjs` passes flagged hosts back as `--domain`. Not established here: how long certificate issuance took before the deploy, as the first probe (immediately after the press) returned no answer and the next probe was after the deploy.

## Deliverable 8: after the one attach, does a shelter wait on Lutan's keyboard?
- **Content (words, pages, photos, contact):** no, it is the shelter's own admin screen; saved and read back above.
- **Found, would still wait, for the planner:** Google sign-in on a NEW host needs that host's `/auth/callback` in the Supabase redirect allow-list (`check-deployed-hosts.mjs` lists only `test.lannacare.org` and `cooperjaidee-test.lannacare.org`; the new host is not there, and the check passes because it only looks at hosts in its own deployed list). Password sign-in worked without it. That entry is a Supabase setting nobody has a no-hands path for (`#hrotx` / `#lcalg` are about content and the logo, not this). Not measured: whether Google sign-in on this host is refused.
- An **external** domain also needs the shelter's nameservers pointed at us (their registrar).

## Cleanup
Scratch driver deleted; dev server stopped. Dev-signin logins left (other streams may hold theirs). Visiting hours on test-shelter-2 left as written (disposable test data).
