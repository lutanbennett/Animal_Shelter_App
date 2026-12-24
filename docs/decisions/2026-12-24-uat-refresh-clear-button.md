# UAT refresh: the Clear history button (#uatch t2)

The button sits beside the "Earlier refreshes" heading, asks "are you sure" through the same confirm dialog Start and Stop use, and
calls `product_admin_clear_uat_refresh_history()` (0621) through the signed-in client, so the database's own product-admin and aal2
checks stay the security. It is drawn only with the second step done (`canWrite`), as Start and Stop are.

"Nothing to clear" is worked out from the rows the page already loads, by the function's own rule: the latest run is always kept, so
the button shows only if some earlier run is finished, failed or stopped. Queued and running runs are kept too. After a clear the
page says how many runs were removed. No migration; the page reads the 10 newest runs, so a run beyond those only counts once older
ones are cleared and it appears.
