# A blood report that does not match the animal is asked about (#btchk t4)

2026-12-31.

**Before:** `scripts/upload-blood-work.mjs lookup` read each resident's species and sex and printed them for whoever was
reading the report. Nothing compared them, and `load` checked only the resident code.

**Now:** one rule, `src/lib/blood-values/report-match.ts`, used in both places.

- A name matches only if one of the report's names is the resident's name, Thai name or another name it goes by (bracket and
  slash parts included). **A close spelling is a mismatch:** the person rules on it.
- A species or sex word the rule does not know is "cannot tell", which warns. Nothing is compared where the report does not
  print it or the record does not hold it.
- **Loader:** a plan must carry `patient` (names, species, sex as printed). On a mismatch `load` writes nothing and says what
  differs; `--confirmed name,sex` repeats it for only the fields the user was asked about. The dry run lists what was waved
  through. The confirmation is not stored (no migration).
- **App:** nothing reads the file, so the blood test form has three optional boxes for what the report says. A mismatch shows
  a warning with a tick that Save requires. The boxes are not saved. It is a warning, not a permission check, so it is only
  in the browser. A model filling the form later can fill the same three boxes.

**Found, not done:** attaching a file to a test that already exists (the Blood Tests tab, the upload centre's and the Add a
file routes) has no such boxes.
