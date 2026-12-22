# The slip's already-recorded warning opens the very bill or repayment (#bphfl t19)

- **Why `?bill=<id>` "did not filter":** it never filtered, by design. `/bills/list` reads `?bill=` and puts that one bill FIRST (read alone if it is older than the newest 100). So the link works, it just pins rather than filters. The fault was the warning: `SlipRefField` linked to the bare page (`/bills/list`) and dropped the id.
- **Link target by holder:** bill -> `/bills/list?bill=<id>`; repayment -> `/bills/owed#repayment-<id>` (the smallest honest "place of its own": an anchor on the repayment's row, no new page); waiting slip -> `/bills`.
- **Activity gating (buttons follow cards):** the href is computed server-side in `checkSlipRef` (`src/app/bills/actions.ts`) and is null unless the login holds what the destination page asks: `bills.all` for `/bills/list`, `bills.reimburse` for `/bills/owed` (`requirePermission` in each page), the existing `canUseBills` for `/bills`. The client draws "Open it" only when `href` is set.
- **Not done:** a driven headless-Chrome proof (a login with the card follows the link, one without sees none) was not run in this session; for the planner.
