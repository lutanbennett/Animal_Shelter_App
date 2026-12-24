# The New mark's dismissal follows the login (#nvdsm t1)

Lutan, 2026-12-25 (item filed with his yes). #2737 kept the dismissal in the `nav_seen` cookie only, so dismissing a mark on the PC left it on the phone.

**Chosen:** a small table `login_nav_seen (user_id, route)` (migration `0632`), read beside the cookie. A mark is hidden if the stored list OR the cookie says dismissed. Dismissing writes the row and sets the cookie; a failed write still hides it in that browser.

**Why a new table and not `login_nav_layout` (0612):** every row there must name a hub (`hub` check) and a partial unique index allows one "original" per login and route. A dismissal has no hub and is not a placement, so storing it there would need a fake hub value or a nullable hub that weakens both constraints. Same policy shape instead: own-row select/insert/delete, shelter scope by 0392, anon nothing, 200-row cap.

**Not a permission.** Like the saved layout it is not card-gated: it changes only the person's own view and nothing it records opens or hides a page. The cards are still re-checked when the tile is drawn. The rls_definer policy follows the 0612 shape, which `check-hard-coded-security.mjs` accepts without a new registry record (proven: it reports no coded security outside the Admin bypass).

**Unchanged:** the 60-day window and the move/replicate rule in `isNewPage`; the cookie is not removed.
