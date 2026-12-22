# 2026-12-22 - save_bill() untyped tax uses the shelter's rate (#regst t10 part 2)

Migration 0605 recreates save_bill() identical to 0580 except an untyped, applicable line's tax is amount * rate / (100 + rate), rate read from shelters.tax_rate for the bill's shelter. A shelter with no tax (null) gets rate 0, so an untyped line carries 0.00. A typed figure is unchanged. A 7% shelter gives exactly the old 7/107.

Proof: begin/rollback harness on dev: 10% -> 110 gives 10.00; 7% -> 77 gives 5.04; no tax -> 0.00.

Not done: Australia browser pass (editing a non-Thai shelter's region row was refused for the previous stream and is not mine to do on test-shelter-2); donation, shop and receipt screens (open questions in 2026-12-22-currency-outside-bills.md remain Lutan's).
