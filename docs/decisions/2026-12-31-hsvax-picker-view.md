# The Health schedule reads vaccine names through the picker view (#hsvax t1, 0677)

`vaccination_due` is `security_invoker` and joined `immunization_types`, which only `reference.types` Read opens (0155).
A login holding only `view_health_schedule` got blood tests, no vaccination rows and no message.

**Chosen:** the view joins `picker_immunization_types` (0155, 0600) instead. No policy, grant or card changes.

**Rejected:** widening the table's select policy to the Health schedule activity. The table carries stock and cost
columns, which 0155 deliberately closed to vaccine-record readers; a wider policy would have opened them.

**Consequence:** the picker opens on `medical.immunizations` Read or `reference.types` Read, so the view now returns
rows to any login holding either (and `resident.record`). Such a login already reads the doses and the vaccine names.
The service role reading the view now depends on `has_permission()`; no code does so today.
