# Holding emailed files while Drive is disconnected (#emhld t2)

2026-12-18. Built to the specification in `2026-12-17-holding-area-schema.md`. Code: `src/lib/holding/`, both `/api/*/email` routes,
`worker/bills-email.mjs`. No migration.

- A refusal (7 days, or the cap) answers **422** with the sentence for the bounce; the Worker passes it on. Any other failure keeps
  today's 500 and wording. Never connected and a shelter's own environment missing the platform settings both stay as today.
- A redelivery checks `held_files` as well as the inbox, so a file waiting in the holding area is not filed a second time if the
  sender resends after a reconnect.
- When an email has several attachments and a later one is refused, the bounce says how many were already kept, so they are not sent again.
- The Bills card is now made inside the filing attempt; a failed attempt removes it before holding, as it removed it before answering 500.

## Found, for t3
`held_files` has no column for what arrival established about the sender of a bill: `supplier_id`, `email_sender_check`,
`email_auth_results`, `email_received_at`. The checks run on arrival, but the drain cannot put their result on the card. t3 needs either
those columns (a migration) or to file held bills with the supplier unset.

## Where holding works
It needs `BACKUP_GOOGLE_OAUTH_*` and `PLATFORM_DRIVE_FOLDER_ID` at runtime. Seen on 2026-12-18: set in production's deploy file and on
the Pi; not set in the test or UAT deploy files, so a disconnected shelter there still has its email bounced.
