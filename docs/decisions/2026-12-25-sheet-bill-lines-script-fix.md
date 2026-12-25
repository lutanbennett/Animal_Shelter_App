# correct-bill-lines.mjs: first production dry run failed, two faults fixed

1. The dry-run read-back put a text value into a numeric variable (22P02). Fixed: text variable.
2. Bill 96 on production does not carry the six lines in the expected shape. Matching now compares the multiset of amounts, not positions, and when a bill does not match the script prints every line it found (position, amount, description) so the next step is read from the real rows.
Proved on dev with a fixture shaped like the production rows (Novel: one 3,530 line, null description; the other with six lines out of order): dry run, apply and read-back all correct, fixture removed.
