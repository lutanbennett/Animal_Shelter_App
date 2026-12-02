# Cooper's page is always reachable (#cpstr)

Decided 2026-12-02 by the `cooper-page-reachable` stream, on Lutan's instruction. It overrides one rule of
`2026-12-01-cooper-page-words.md` ("no photograph, no page"); the rest of that file (words in the dictionaries, console lines over them,
what was deliberately not said) still stands.

## His words
After being told twice the page was his (a review, then a production photo upload): *"#cpstr cannot be mine as it is still not accessible
from the cooperjaidee.org home page. Until that happens I can't review it"*; *"if I can't navigate to the page how can it be mine"*;
**"Put #cpstr back to buildable — it is yours to fix"**.

## Inherited evidence (planner, 2026-12-02, both hosts on 0.52.0 `e1f9b8b37`)
| | `/` | `/platform/about` | `/platform/cooper` |
|---|---|---|---|
| test | 307 to /platform/about | 200, one Cooper link | 200, one image |
| production | 307 to /platform/about | 200, no Cooper link | 200, no image |

Same code; only data differed. The gate asked for an uploaded photograph, which test had and production did not.

## The defect, in one sentence
`cooperHasContent()` asked "has a photograph row been uploaded in this environment's database?", so a page whose words ship in the build
was reachable only where someone had uploaded a file.

## Shape chosen: gate on nothing; the photograph is an enhancement
`cooperHasContent()` now returns true. Menu (`ProductNav`), sitemap (`cooperIsLive`) and page (`load()`) all call it, so they agree on one
condition: always. The page already falls back to a single narrow column with no photo (`photo ? "lg:grid-cols-2" : "max-w-3xl"`), and
the photograph still appears beside the words once uploaded, with no code change. Rejected: shipping the photograph as a repository asset,
because the repo is public and committing a personal photograph is Lutan's disclosure decision. The sitemap stays closed to search with
every other platform page (`PLATFORM_SEARCH: "closed"`), by design.

Trade-off accepted: the tribute may be seen without a picture until he uploads one. He chose reachability over that.
