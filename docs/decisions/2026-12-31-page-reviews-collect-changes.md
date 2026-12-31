# Page reviews collect changes; one stream builds them

**Decided by Lutan, 2026-12-31** (`#pgchk`): *"For efficiency, can we get the page review streams to add the changes to backlog
items rather than updating themselves, this allows us to capture a group of changes and run them as a dedicated stream as opposed
to every review stream doing updates itself"*. He then agreed the shape below.

**It replaces** building in the review stream, which `2026-12-29-page-check-ui-needs-lutan.md` records as our reading and not
something he was asked. Everything else in that file stands: the UI part is still a conversation with him, in the stream.

**The shape.** A review checks sizing and speed, talks through the UI, and records his answers. Every change he agrees to goes on one
shared item, `#pgfix`, grouped by what it touches and not by page. He sees the full list once and says yes before it is filed. The
planner puts the open `#pgfix` tasks into the next plan as one stream.

**Why it is better.** Three reviews run at once and mostly meet the same shared parts (header, menu, buttons), so three streams
building would edit the same files. One fault on six pages is fixed once. A review's PR holds no app code, so it needs no build.

**`#pgfix` does not exist until a review agrees a change:** the backlog refuses an open item with no open task. The steps are in
`docs/page-checks/README.md`.

**The cost, accepted:** he does not see an agreed change on the screen in the same sitting.
