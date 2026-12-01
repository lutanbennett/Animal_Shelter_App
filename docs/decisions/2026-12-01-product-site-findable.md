# The product site's search switch, proven both ways; dead console lines marked, not deleted

2026-12-01 · `#cjseo` (remainder), `#hsfl0` · branch `claude/product-site-findable`

## Step zero

All six of the planner's points were confirmed by reading the files: `PLATFORM_SEARCH` registered in
`scripts/lib/runtime-config.mjs` and `"closed"` in `wrangler.jsonc`; `robots.ts` and `sitemap.ts` branch the product host
first; `/sitemap.xml` and the Thai product pages are in `PLATFORM_KEEPS`; the about page carries canonical, hreflang, Open
Graph, JSON-LD and robots from the same switch; `searchTitle` is fixed. None was rebuilt. `src/lib/public-site.ts` was
**not** edited.

## The switch, read on both sides (dev only)

Instrument: `curl` against `next dev` on port 3008, started as
`PLATFORM_HOST=cooperjaidee.test PLATFORM_SEARCH=<value> npx next dev --port 3008`, every request sent with
`Host: cooperjaidee.test` so the app treats it as the product host. No deploy was taken and nothing outside this dev
server was switched; production stays `"closed"`, which is Lutan's to change.

| | `closed` | `open` |
|---|---|---|
| `/robots.txt` | `User-Agent: *` / `Disallow: /` | `Allow:` for each product page, English and Thai (home, six features, Cooper), then `Disallow: /`, and `Sitemap:` |
| `/sitemap.xml` | empty `<urlset>` | the product pages, each with `hreflang` en/th alternates |
| `/platform/about` | `<meta name="robots" content="noindex, nofollow">` | `content="index, follow"` |
| `/th/platform/about` | `noindex, nofollow` | `index, follow` |

The page and `robots.txt` agree in both states and in both languages. Canonicals were self-referencing in both languages.

## Where the home `metaDescription` words live now

Old: a list of six features, with no mention of the records staying the shelter's. New, leading on the page's two claims:

- EN: *CooperJaidee is animal shelter management software that brings a shelter's daily work into one place, while the
  photos and receipts stay in your shelter's own Google account.*
- TH: *CooperJaidee คือระบบจัดการศูนย์พักพิงสัตว์ ที่รวมงานประจำวันของศูนย์ไว้ในที่เดียว โดยรูปภาพและใบเสร็จยังเก็บอยู่ในบัญชี Google ของศูนย์คุณเอง*

Changed in **both** places, because the `0442` row overrides the dictionary:

- the dictionaries (`en.ts`, `th.ts`), which ship with the next deploy;
- **dev's** `platform_content` row (`page='home', key='metaDescription'`), updated by one `update … returning` through the
  Management API. Both `curl` reads above show the new words served.

What each environment will serve: **dev and the test site (same database)** serve the new words now. **UAT and
production** keep their own `0442` row with the old words, which outranks the dictionary, until someone edits that line in
`/platform/content` there (no deploy needed). This stream cannot write those databases.

## Mark, not delete (`#hsfl0`)

**Chosen: the console works out which keys each page draws and marks the rest.** `renderedProductKeys()` in
`src/lib/site/product-content.ts` walks the same paths `overlayProductText` does, but for the home page only over the
fields the home and Cooper pages actually draw (`HOME_DRAWN`; band 0's mock-up only, since #cjtwo), plus `hero.photo`;
each feature page reads its whole subtree plus `photo`; Cooper's page reads its five fixed lines. A row outside that set is
shown read-only with *"No page shows this line, so editing it would change nothing…"*, its photo controls are not drawn, and
only Remove is offered. The page's heading shows how many such lines it has.

**Rejected: deleting the rows.** A write to three databases (one production, mid-release), it needs a migration number this
stream does not hold (port 3006 has the batch's only one), and the next orphaned key would be just as silent. Marking reaches
every environment with one deploy and catches future orphans.

**The cost of marking:** `HOME_DRAWN` is a list that must keep in step with the home page. A key added to the page but not
to the list would be marked inert while live. The comment on it names the files. A test pins the overlay walk to
`overlayProductText`'s own key requests so the path rules cannot drift.

## Dead rows counted

Dev (`qxkmhwybjggxvsfxsxbd`), 2026-12-01, query `select page, key, en from public.public_platform_content order by page,
key`, each row classified by `isRenderedKey(renderedProductKeys(en dictionary …))`:

**330 rows, 67 inert**, all on page `home`:

- 55 `bands.1-5.mock.*`, 1 `readMore` (PR #1957's 56);
- **11 more it did not count:** 6 `bands.N.slug` (the overlay skips `slug`: it is code, not words), 1 `otherPages` and
  4 `signIn*` (read by the feature pages and the `/platform` layout straight from the dictionary, never from rows).

Test shares dev's database. **UAT and production were not measured**: a worktree cannot read them. They were seeded from
the same `0442`, so the same 67 is likely but not established.
