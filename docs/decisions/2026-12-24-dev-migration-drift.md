# Dev against seven migrations edited after they were applied (#mdryr t5)

2026-12-24. Dev (`qxkmhwybjggxvsfxsxbd`) was compared with 0567, 0571, 0573, 0574, 0583, 0586 and 0588. Method: snapshot every
function (body hash, owner, grants), view, table grant, column and policy in `public` and `private`, re-run the committed file's own
statements on dev, snapshot again; any difference is drift that dev held and the file did not. Then `--rerecord-checksum` for each.
No file under `supabase/migrations/` was edited and no migration was added.

| File | Dev matched the committed file? | What was done |
|---|---|---|
| 0567 | Yes, no difference | Checksum re-recorded |
| 0571 | Not re-runnable: it names `residents.breed_th`, which 0600 dropped. The view has since been replaced by later migrations | Not re-run; checksum re-recorded |
| 0573 | No: `supplier_payees_not_both()` and the `supplier_payees_select_perm` policy differed (the policy now asks `bills.all`) | Re-ran the file; dev now matches |
| 0574 | No: `bills_inbox_slip_never_a_bill()` and `attach_slip_to_bill` differed (owner/body) | Re-ran the file; dev now matches |
| 0583 | No: `expense_report` and `expense_month_only` differed | Re-ran the file; dev now matches |
| 0586 | No: `record_file_is_held`, `record_files_waiting` and view `records_awaiting_document` differed | Re-ran the file WITHOUT its two `held_files` check constraints, which 0587 superseded (`pending_photo`; six dev rows use it); dev now matches |
| 0588 | No: `waiting_history`, `private.waiting_total`, `product_admin_waiting_counts`, `product_admin_waiting_history` and `record_waiting_totals` differed | Re-ran the file; dev now matches |

## A mistake in this work, and its repair

Re-running a file restates objects that LATER migrations replaced. The re-runs of 0574, 0586 and 0588 put back older versions of
`mark_bill_card_slip` (an old three-argument overload 0590 had dropped), `records_awaiting_document` (0593/0605), and
`waiting_history` (0604); the 0605 repair run in turn reverted `save_bill` (0623). All were repaired the same day: dropped the stale overload,
and re-applied 0605, 0604 and 0623 (each the latest definition of what it touches). Lesson for the next one: before re-running a file, list
the objects it defines and check which later migrations redefine them; run those after, in order.

One unresolved oddity: `waiting_history` held a body before this work that matches neither 0588 nor the committed 0604 (now applied).
Dev now holds exactly 0604's.

## Out of scope, found

`--status` on dev still lists 0598, 0602 and 0607 as edited after apply. Not in this task; for the planner to file. Production and UAT were
not touched.
