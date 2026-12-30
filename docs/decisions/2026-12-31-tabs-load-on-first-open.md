# Photos to approve and Settings, Website load a tab when it is first opened (#pgown t3)

Both pages now have the server render only the open tab (`?tab=`). `src/lib/use-kept-tabs.ts` keeps what has been
opened, hidden but mounted, so typed text and ticked photos survive a switch. Opening a new tab is a navigation to
`?tab=`, so a re-read after a save refreshes the tab on screen.

- Photos to approve counts each list with a `head` count (`countWaitingByKind`, also used by the home tile). A kept tab
  whose count changes is dropped and loaded again. A change that leaves the count the same is not noticed until reload.
- A count is of the rows, so it can exceed the list by a photo whose resident the login cannot read (the list leaves it out).
- Photos to approve writes `?tab=` into the address on arrival, so approving does not move the server to another tab.
- The website tab list is in `tabs.ts`, a plain module: the server page cannot read an array exported by a client module.

## Measured on dev (admin, one PC, headless Chrome, 2026-12-31)

Server requests to Supabase on first load: Photos to approve 109 before, 99 after; Settings, Website 51 before, 44 after.
Most of the rest is the layout and photo lookups. The saving on Photos to approve grows with the queue (one candidate
lookup per unnamed photo is no longer made until that tab is opened).

Page load time: **no difference could be read.** Medians of seven loads, `next dev`, other streams building:

| Page | Round | Before (load %) | After (load %) |
|---|---|---|---|
| Photos to approve | 1 | 6144 ms (11) | 7706 ms (33) |
| Photos to approve | 2 | 6719 ms (88) | 7355 ms (100) |
| Settings, Website | 1 | not read | 2983 ms (33) |
| Settings, Website | 2 | 5490 ms (88) | 2754 ms (100) |

The machine was too busy for this to show either a gain or a loss. It was not measured on a deployed build.
#pgown's rule drops a task that makes no real difference; that is not established either way, so it is kept, and the
planner may want a quiet-PC or test-site reading.
