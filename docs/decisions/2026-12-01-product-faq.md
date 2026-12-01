# The product site's questions page (`#cjfaq`), 2026-12-01

`/platform/faq` and `/th/platform/faq`: what a shelter asks before it enquires, answered in one place.

## Where the words live: the dictionaries, not the content store

Chosen: `t.admin.productAdmin.faq` in `src/lib/i18n/dictionaries/en.ts` and `th.ts`.

- **Every answer has to stay traceable to a record** (below). The console store lets anyone with the product-admin console
  rewrite an answer with no source and no review; a public promise about data, backups or leaving should change through a
  PR that cites what changed.
- **The page is useful the day it ships** with no seeding step, and Lutan is not handed a second empty page to fill (he
  already carries Cooper's).
- **Cost:** a wording change needs a developer. If he wants the answers editable later, the overlay pattern the feature
  pages use (`overlayProductText`) can be added over these defaults without moving them; no schema is needed for that.

## Every answer and its source

| Question | Source |
|---|---|
| Who is it for | The product home page's own claim, "It runs the shelter" (`#cjtwo`); built with and used daily by the Lanna shelter (production since 2026-09) |
| How staff sign in | Google today (the login page's only button in production); Microsoft built in PR #1948, provider off (`2026-11-30-microsoft-signin-beside-google.md`, `#othsg`). The emailed link (`#39ov2`) is undecided and is not mentioned. "Only sees what the shelter has given them access to" is the card rule (`CLAUDE.md`) said in plain words |
| Where records are kept | Per-shelter policies (`2026-11-16-dev-and-ci-send-the-shelter-header.md`, 0392): no shelter header, no rows |
| Photos and documents | The shelter's own Drive, connected by the shelter (`#offbd` item text; `2026-11-30-offboarding-a-shelter.md` (a)) |
| Backups | Daily at 03:00 (`2026-10-12-daily-backup-prune-by-age.md`), age-encrypted (`2026-09-30-backup-encryption.md`), kept 14 days (`--keep-days 14`, same file), restore exercised three times (`2026-11-09-restore-risk-settled.md`) |
| Languages | English and Thai dictionaries; product site Thai addresses (`2026-11-25-product-site-language.md`) |
| Leaving | Closing touches only `archived_at` (0428; `2026-11-30-offboarding-a-shelter.md`); the per-shelter export (`#sxyw3`); and Lutan's two answers of 2026-12-01 on `#offbd`: the address keeps answering a plain "no longer here" page and is never reused, and a departing shelter (its history log refuses deletion by trigger, so the page says plainly that the history stays with us)'s records are never deleted |

## Deliberately left out

**Price and what is included, what support a shelter gets, any trial and its length, and anything contractual.** None is
written down anywhere. The page has one question, "What does it cost, and what support is included?", answered only
"We talk about this with each shelter when you enquire." That wording is a choice, not a policy: it promises nothing
except a conversation, which the enquiry form already offers. It is for Lutan to replace with real answers.

## Navigation

`ProductNav` takes a `faqLabel` and draws the page twice: a top-level link beside Overview and Product (so it is one press
from every product page), and an entry in the menu's About column. `PRODUCT_FAQ` is added to `PRODUCT_PAGES_EN`, so the
sitemap, robots and the Thai rewrite pick it up from the one list; `public-paths.ts` and `site-hosts.ts`'s keep-list name
it explicitly as they do Cooper's page. The enquiry button links to `/platform/enquire`, which has no Thai address.
