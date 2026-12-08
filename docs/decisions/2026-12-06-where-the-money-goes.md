# Where the contributions go: a typed public page (#cstrn)

**SUPERSEDED 2026-12-08** for the list of costs and who types it: Lutan asked for a tally that grows by itself. See `2026-12-08-spending-tally.md`. The income line and the public wiring below still stand.

**Shape (a), his choice, 2026-12-05:** a typed page, no schema, no admin screen. Shape (b), a ledger in the database, is right
"the day the list is long enough to add up wrongly by hand"; shape (c), nothing public, forfeits the point.

**Income: one total in, an itemised list out (his answer, 2026-12-05).** Income is per shelter, and naming what each shelter paid
exposes a small shelter's finances to its neighbours and donors. A single total is honest without publishing anybody else's business.

## What was built

- `/platform/spending` (and `/th/platform/spending`): `src/app/platform/spending/page.tsx`. Words and figures only, no photograph.
- Every line is a `platform_content` row, page `spending`, laid over the dictionary (`overlayProductText`), so a missing row never blanks it.
  The list is `items.N.date|what|cost|kind` for N = 0..11; **a row with a blank `what` is not drawn**, so twelve slots are empty room.
  Twelve is the ceiling of a typed list: beyond it the ledger (shape b) is the answer, which is his own test for when to build it.
- The Thai is not typed: it is the existing `translations` queue, and the page reads approved Thai only, English otherwise. The `th`
  dictionary subtree holds English on purpose, so a Thai reader sees English until a person approves the Thai (widen, never narrow).
- A link from the home page's cost section (`spendingLink`, in `HOME_DRAWN`, so it too is typable).
- Public wiring: `PRODUCT_PAGES_EN`, `PUBLIC_PATHS`, `LOCKED_PUBLIC_PATHS`, the Thai rewrite, the platform host's keep-list, the
  sitemap (all from `platform-features.ts`), the permission catalogue entry, and the translations approval's `revalidatePath`.

## Step zero 4: are keys declared in code? YES.

The console's page list is `buildMirror` (`src/lib/site/product-mirror.ts`), built from the dictionaries. A stored row the mirror has no
slot for is not lost: it goes to "Other lines", editable but marked as not read. So a new page is typable **after the next deploy**
that adds it to `buildMirror`, not before. This page's keys are added there (`spending` subtree); the editor itself is unchanged.
`actions.ts` was not touched.

## The two open questions, built one way each

1. **Date of the total.** Built: a typed line `inAsOf` shown under the total as a period covered ("to 30 November 2026"), drawn only
   when the total is. Alternative, for him in one line: show the date the row was last edited instead (automatic, but it says when
   somebody typed, not what the figure covers).
2. **Empty state.** Wording he may want to change: *"Nothing is listed here yet. When the project buys something or pays a subscription,
   it will appear here."* The total shows *"Not published yet."* until `inTotal` is typed.

## Placeholders

Dev holds placeholder rows only, every `what`, the total and the period prefixed `[Placeholder]`. Production holds none, so the live
page shows the empty state until somebody types real figures from the receipts. That is why `#cstrn` is **not ticked**: it is reworded
to say the page is built, and tagged `waiting:lutan` (typing figures at Platform -> Content needs the receipts and his second step).

## Not done, found, left

- Not a card question: no card added, no role named. The page grants nothing; editing is the console's own product-admin gate.
- Proof of the editor was by construction (the mirror) and not by a signed-in press: a dev login is not on the product-admin list.
- The seed script was a scratch file, deleted; it wrote 18 rows through the service role to dev.
