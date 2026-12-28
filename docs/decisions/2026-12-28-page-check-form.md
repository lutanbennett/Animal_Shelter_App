# Page checks: the form, and what the tools needed (#pgchk.t1)

- **One result file per task in `docs/page-checks/`**, from `_template.md`, with `residents.md` as the worked example. Screenshots go to
  the main checkout's `.local/page-checks/`, never the repository.
- **The existing tools were extended, not copied.** `check-phone-width.mjs --width=768|1024|1440` gives the iPad and PC passes (Lutan added the
  iPad sizes to every page check the same day). The 44 px rule is judged up to 1024, because iPads are touched; the 16 px rule is the phone's. `time-pages.mjs --pages` narrows to the pages of one task, and now records first paint and
  layout shift, so "shows something straight away" and "jumps around" are figures rather than impressions.
- **The phone-width check could not run** since the per-shelter change: its rows had no shelter, a role key matched one role per shelter,
  and it seeds a `clinics` table that 0564 dropped. The first two are fixed; the clinic row is now skipped with a warning, so clinic
  `[id]` pages are not covered. Rewriting that seed for the supplier tables is a follow-up.
- Whether a press responds stays a short throwaway script: no tool presses buttons, and `time-pages.mjs` is read only on purpose.
