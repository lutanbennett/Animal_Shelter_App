# Cooper's page did not appear on test because test was running the gate before the photo gate (#cprdr)

## The fault, in one sentence

The test site was serving build `90370ecc5`, whose `cooperHasContent()` opened the page only when a `heading` line had English
text in the content console; the gate that opens it on an uploaded **photograph** arrived afterwards in `d5bc5a1e0` (#cpstr) and
had never been deployed to test, so the photograph Lutan uploaded correctly was read and ignored.

Anyone can test that sentence: `git show 90370ecc5 -- src/lib/site/cooper-page.ts` (or `git diff 90370ecc5 d5bc5a1e0 --
src/lib/site/cooper-page.ts`) shows `return !!content.get(COOPER_HEADING_KEY)?.en.trim();` at the deployed commit, and
`git rev-parse --short HEAD` in `~/Animal_Shelter_App_test` on the Pi printed `90370ecc5` on 2026-12-02 before the redeploy.

## Inherited evidence (measured by the session that filed #cprdr, 2026-12-01)

1. The data is right: one `cooper` row, key `photo`, `drive_file_id` set, readable with the anon key through the unfiltered view (`0441`).
2. The gate in today's source is `!!productPhotoId(content, "photo")`, so it should be open.
3. The deployed build contains the code: `cooperLabel` is in `0f41737e8`, an ancestor of the deployed `90370ecc5`.
4. It is not caching: `DYNAMIC`, `no-store`, a cache-busting query returns the same HTML.
5. The served `/platform/about` lists no Cooper entry and the sitemap names it zero times.

**Where (3) went wrong, and why it is worth recording:** `cooperLabel` exists in BOTH the old and the new gate's commits, so it
proves the nav entry was deployed but says nothing about which gate decides it. The marker to look for was the gate itself.

## What was measured here, 2026-12-02

- Local `next dev` on this branch, signed in as admin and signed out: `/platform/cooper` 200, `/platform/about` lists it.
- The same with `PLATFORM_HOST=localhost` and no shelter header (the shape test's platform host has): page and nav present.
- A local **production** build (`next build` + `next start`) in that shape: page and nav present.
- On the Pi: its test clone reads the dev project (`qxkmhwybjggxvsfxsxbd`, also the only project baked into its build), its own
  anon key reads the photo row (200, id set), nothing platform-side is prerendered, and its only cached fetch is unrelated
  (`/auth/v1/settings`). Its app asked directly on `127.0.0.1:3001` still answered not-found: so the fault was the build, and the
  build was the old commit.
- The sitemap on test is **empty for every page**, by design: `platformSitemap(origin, false)` returns `[]` while test's product
  search is closed (`src/lib/platform-seo.test.mjs`). It is not part of this fault; it would list Cooper only once search is open.

## The fix, and why there

No code was wrong, so no code changed. The fix is the deployment: `deploy-pi.sh --env test` on the Pi (test is unguarded, and
test deploys are Claude's since 2026-11-28), from current `origin/main`. The Pi is what serves test (`x-lanna-served-by: pi`).
Patching the page, the nav and the sitemap would have been three patches to correct code.

## The redeploy is blocked, and on what

`deploy-pi.sh --env test` was run on 2026-12-02 and stopped at its first clean-up (`rm -rf .next.new .next.prev`, line 219):
`.next.prev/cache/fetch-cache/` in the test clone is owned by **root** (dated 30 November, left by an earlier run), and the deploy
user's passwordless sudo covers only the service restarts. Nothing was built or restarted, so test still serves `90370ecc5` and the
rollback copy is untouched; the clone's checkout itself did move to `98e0d89fa`, which changes nothing served. **Lutan's one
step:** `sudo rm -rf ~/Animal_Shelter_App_test/.next.prev` on the Pi. After that any session can run the deploy and read the page
back. Separately worth a look (for the planner to file): `systemctl show lanna-care-test -p User` printed `User=root`, which is how a
root-owned file can appear inside a clone the deploy user must be able to clear.

## Still true

- **Production runs `0.51.0`, which carries neither the Cooper page nor its photo gate**; it appears there when a release
  containing `d5bc5a1e0` is deployed, which is Lutan's.
- The release note for the page belongs to #cpstr's PR (it is that change a visitor sees); this PR changes nothing a user sees.
