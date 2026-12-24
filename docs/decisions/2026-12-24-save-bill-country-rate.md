# save_bill() takes an untyped line's tax from the country row (#regst t10, 0623)

0605 moved save_bill() off the fixed 7/107 onto the shelter's own `tax_rate`, but 0607's country row
(the rule `shelter_region()` applies: the country row wins when `country_code` matches one) was not read.
On an Australian shelter whose own `tax_rate` was still 0/7 the line tax came out at the wrong rate, which is
why #2734 saw a "Has GST" line with no typed amount refused (the lines no longer reconciled with the printed GST).
0623 changes one line of the function: a matching country row's rate wins, else the shelter's own column, else 0.
It joins by the shelter being saved (`v_shelter`), not `current_shelter_id()`, so the body stays as it was.
Proof: `supabase/harness/0623_save_bill_country_rate_harness.sql` (AU 10/110, TH 7/107, shelter column left at 0).
