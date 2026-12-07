# 2026-12-07: Platform rename order (`#rnmcp`): the judgements behind `docs/platform-rename-order.md`

**Status: the order is a PROPOSAL awaiting Lutan. Nothing was renamed or changed anywhere.**

- **History** is any document recording what was true on a date, plus past release notes and applied migrations. It keeps the old names.
- **`docs/shelter-settings-registry.json` is a live file**: two CI check scripts read it. The app does not.
- **`test.lannacare.org` and `uat.lannacare.org` are proposed to stay**, against the item's list, because they are the shelter's
  addresses (2026-11-15 hostname decision; account-move runbook's own rule). Approving the order approves this.
- **Workers:** Cloudflare's beta API and changelog describe an in-place rename; no page says secrets, domains, cron or history
  follow. So the order trials it on a throwaway Worker rather than assuming either way. This stream did not run the trial: it
  would have meant building a Worker.
- **Not reached:** the live Worker custom-domain and cron lists; UAT and production `shelter_hosts` and redirect lists (no values
  files in this worktree); the WAF rule; the Meshnet device name; the Google connect client's redirect values. Auto mode refused a
  script that would have read several of these using the deploy tokens from the main checkout's values files; it was not retried
  by another route. Each is named with its page in the inventory, and each is read at the start of the step that depends on it.
