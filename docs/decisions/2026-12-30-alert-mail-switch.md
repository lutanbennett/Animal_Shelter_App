# Gets system alerts by email: where the switch lives and what it covers (#almut t1)

Asked by Lutan 2026-12-29. A switch per Admin, on unless turned off. It decides who is mailed and nothing else, so it is
not a permission and no card is involved.

## Where it is stored

- Shelter Admins: `user_roles.gets_alert_mail`, so it is per shelter. One shelter cannot silence a login for another.
- Product administrators: `product_admins.gets_alert_mail`. They are a platform list with no shelter, so they cannot share
  the first home.

A login on both lists has two switches. Re-adding an Admin role starts switched on again.

## Where it is pressed

Under the Status alert mail tile: on System status (Admin only, like the page) and on the platform console (product
administrator at the second step, like the console's other writes).

## Which mails follow it (planner to put to Lutan)

- **Follow it:** status check failures and recoveries, the test alert, Google Drive disconnected/reconnected, calendar
  sign-in stopped/working. These say the system is broken.
- **Do not follow it:** a vet visit cancelled or moved from the calendar, and the daily "files are waiting for Google
  Drive" notice. These are work to do about animals and files, and switching off "system alerts" should not hide them.
  The trial-ending notice is also unchanged.

## The last one

Turning off the last person who would be mailed opens a confirmation saying nobody will be told. The action refuses the
same press without it, and the list shows a red line while nobody is on.
