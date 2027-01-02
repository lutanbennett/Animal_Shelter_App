# The test site's 24 s / 60 s loads: not reproduced (#tslow t1)

Measured 2027-01-02 from the development PC, CPU 6-19%, no build running (checked before and during).
Tool: `node scripts/time-pages.mjs --base https://test.lannacare.org --pages "/residents,/residents/[id]" --rounds 3 --filters 0 --cards-per-page 1`
(one throwaway one-card dev login, browser cache off). Figures are "usable" / first byte, ms.

| Page | Load 1 | Load 2 | Load 3 |
|---|---|---|---|
| `/residents` | 10942 / 3300 | 3572 / 1480 | 3868 / 1357 |
| a resident's page | 5148 / 3035 | 3427 / 1529 | 3045 / 1221 |

So the 2027-01-01 figures (about 24 s usable on the list, a resident's page giving up at 60 s) did **not** recur. The
ordinary 3-4 s is back, with a slow **first** load, the same shape `2027-01-01-slow-pages-cause.md` saw on All bills
(8.0 s first, then 1.8 s). Why a first load is slow is still not established.

## Where the time goes today (not the episode, which could not be observed)

`curl` of the signed-out `/login` page, three times: DNS 13-30 ms, TCP connect 157-196 ms, TLS done 316-388 ms,
first byte 3.2-3.5 s. **The connection costs about 0.35 s; the other ~3 s is spent behind the Worker** (Worker, the Pi
origin at `ORIGIN_HOST`, the app and its dev-database reads), even on a page that reads almost nothing for a signed-out
visitor. Splitting that ~3 s between the Pi and the database was not done here: it needs timing on the Pi itself
(server log spans), which a worktree stream cannot read. That is `#pgspd`'s ground.

## Is the live site affected?

Established: production's signed-out `/login` answered its first byte in 4.6 s, 3.3 s and 0.85 s on three requests at
the same minutes, so production shows the same few-second first byte, variably. Not established: whether production
had a 24 s / 60 s episode on 2027-01-01. No production page was loaded signed in (this stream does not touch production),
and nothing in a worktree records production's past load times.

## Conclusion

Not reproduced. The episode was transient and its cause is unknown; the standing cost (~3 s first byte behind the
Worker, on test and on production alike) is real and is for `#pgspd t2` to measure page by page.
