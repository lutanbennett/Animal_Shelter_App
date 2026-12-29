# Menu layout and Password, as settled with Lutan (pgchk.t125)

- **Menu layout lists what the headings show**, not every page. A card a heading shows that the layout cannot move (a
  sub-section, a second listing) is listed as "stays here". `layoutEditorRows` sits beside `hubPageTiles` to mirror it.
- **The menu tick (`roles.show_menu`) hides the "Your menu layout" link only.** The address still opens: the tick is
  layout, not a card, so it may not refuse a page.
- **A Google sign-in is offered no password boxes**, read from the session's `amr`. It goes by how this session was opened,
  so someone with both must sign in with the password to change it. A forced or reset-link change still shows the boxes.
- **Change password is not on the side menu or the home screen.** The name at the top is the way in, for every login.
