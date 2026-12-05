# Server Action origins: `*.<product host>` (#trlgs)

**Root cause.** `serverActions.allowedOrigins` was built at build time from `APP_HOST`, `PUBLIC_HOST` and `PLATFORM_HOST` (plus `www.`), so Next aborted every Server Action POST from any other address with HTTP 500 / React #441 while every page still rendered; `wrangler tail` logs it as `Ok`. A new shelter's address (`trial-1.cooperjaidee.org`) was therefore born with no working buttons until a deploy listed it.

**Decision (Lutan, 2026-12-05, asked directly):** add `*.<product host>`. He was shown the trade-off (the origin check widens to any subdomain of the product domain, mapped in `shelter_hosts` or not) and chose it, in line with his 2026-12-04 line that a deploy is fine for an external domain.

**Matching rule.** Next matches `*` against exactly one label and never the bare name, so the bare product host and its `www.` form stay listed explicitly (they come from `siteHosts()` unchanged). The wildcard is added in `siteAllowedOrigins()` only, **not** in `siteHosts()`, so `isSiteHostname()` and the proxy do not treat every subdomain as a configured address. It is derived from `PLATFORM_HOST` (a leading `www.` stripped), so each environment gets its own.

**Evaluates to** (APP_HOST / PUBLIC_HOST / PLATFORM_HOST from `wrangler.jsonc`):
- test: `test.lannacare.org`, `www.test.lannacare.org`, `cooperjaidee-test.lannacare.org`, `www.cooperjaidee-test.lannacare.org`, `*.cooperjaidee-test.lannacare.org`
- UAT: same shape with `uat.lannacare.org` and `cooperjaidee-uat.lannacare.org`
- production: `lannacareforanimals.org`, `www.lannacareforanimals.org`, `cooperjaidee.org`, `www.cooperjaidee.org`, `*.cooperjaidee.org`

**Proved (dev, real Server Action POST, `PLATFORM_HOST=cooperjaidee.org`):** replaying the login form's POST with different `Origin` headers: `http://localhost:3001` 200; `https://trial-1.cooperjaidee.org` 200 (answers "That email or password isn't right"); `https://evil.example.com` 500; `https://a.b.cooperjaidee.org` 500 (two labels: not covered, as designed). **Not proved here:** production, which needs the production Worker deploy (Lutan's) and then a wrong password on `trial-1`, expected to answer "That email or password isn't right".

**Unblocks** `#shdom` and `#sndpt` for anything that writes, on the product domain. An external domain still needs a deploy.
