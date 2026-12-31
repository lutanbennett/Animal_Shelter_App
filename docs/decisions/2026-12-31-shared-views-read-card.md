# 2026-12-31 — Which card reads a shared saved report view (#svwrd t1, migration 0675)

- **The card of the view's subject**, the same activity `explorer_base()` asks for its figures. There is no "open the explorer" card:
  the page opens for any subject's card, so "the explorer's own card" could only mean that whole list, and would show a login the names
  and settings of views about records it cannot read. A row holds a typed name plus subject, measure, grouping, filters and dates.
- **Or `reports.explorer_share`.** A holder renames and deletes any shared view, and Postgres needs the row readable to do that. So that
  card reads every shared view of its shelter; opening one still asks the subject card.
- A subject missing from the policy is readable only by the share card. **A new explorer subject is added to the policy as well as to
  `explorer_base()`.** A view with no subject is the same case.
- A login's own personal views need no card, as before. A shared view is not private: its author reads it only with a card above.
- The picker needed no code: it lists what the select returns. The "you lack the card for this view" sentence still applies to
  personal views and to share-card holders.
- "Everyone in the shelter" became "Shared with the shelter" (en, th, lo), which is now what happens. The new Thai and Lao wording has not
  been read by a native speaker.
