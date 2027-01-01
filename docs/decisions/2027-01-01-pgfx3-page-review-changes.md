# #pgfx3: the plan 39 page-review changes

- **44 px by touch, not by width.** Date boxes, the calendar button and drop-down lists grow under `@media (pointer: coarse)`
  in `globals.css`, marked by `data-date-box` / `data-date-button`, so every page gets it and a mouse does not change.
- **Cancel** got the same classes on the seven resident forms that carried the identical small link.
- **Housing history:** Foster and Adopt rows drop the destination status (the heading already says it). With no previous
  enclosure recorded, only the carer or adopter is shown.
- **Immunizations speed (t4).** Cause: the tab read its data in five round trips one after another. Now at once. Measured on
  the dev database, 15 interleaved rounds, the four reads an Admin's English page makes: median 3210 ms in turn,
  1264 ms together, machine load 35%. Whole-page timings on `next dev` were too noisy to use that day (3 s to 53 s on the
  same page, Housing included; see #tslow). **The test site was not re-timed.**
