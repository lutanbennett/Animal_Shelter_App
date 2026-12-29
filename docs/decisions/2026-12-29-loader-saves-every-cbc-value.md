# The blood work loader saves every CBC value (#cbcch t4)

The plan's `tests[].values` holds each printed line as strings (`name`, `value`, `unit`, `range`). The script, not the model, turns them
into `blood_test_values` rows, so the same print always gives the same row.

- **Names** live in `src/lib/blood-values/analytes.ts`: the 15 agreed keys and the names labs print for them. Every other line gets a key
  made from its printed name, so nothing is dropped. The blood test form (t3) and charts (t5) should use the same list.
- **Two names for one thing on one report** (HCT and PCV, same unit): the second is kept under its own printed name rather than refused.
- **Never guessed:** "12,500" is read as thousands; anything else that is not a number is kept as text; a range that is not "low-high" is
  kept as printed. Blank stays null.
- **Extracted, and never over a person:** rows are `value_source = 'extracted'` with the model and time. They are inserted with
  `on conflict do nothing`, so a value already on the test (typed, say, on a test the bill made) stays.
- **Twice:** a second load of the same report is refused as before, so nothing is written.
- A CBC with no values is loaded with a warning, not refused: an unreadable scan must still be fileable.

Reports loaded before this have no values; filling them in is t6.
