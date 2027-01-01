# The 15-minute run gets a ceiling, mail goes in batches, and the day's count comes from Resend (#stkjb t8, #omail t4, t2)

## The :15 and :45 runs

Production only. Read 2027-01-01: the 06:15 UTC heartbeat still said `stages not yet reported` 108 s later. Test's `:15`
and `:45` heartbeats the same morning all finished, at 42 of 50. Production's Worker log is not a stream's to tail, so
**the cause is likely, not proven**. On those ticks translations and label drafts go first, and production drafts labels
while test has no label login. `labelDraftsMaxSubrequests` allowed for one list of missing labels; since Lao it reads one
per language.

- Inside a run, a call past 45 is refused with words (`subrequests.mjs`). Only the finishing write is exempt. Scoped with
  `AsyncLocalStorage`, so a web request in the same isolate is never refused. The reserve went from 3 to 5, as margin for
  what the meter cannot see (it is a floor).
- Label drafts check what is left before each list and each label.
- A note is written before the contended stages. If production still does not finish and the row says it reached them,
  the count is not the whole story: Cloudflare's 10 ms CPU limit for a cron is the other candidate.
- A job that answers 500 now records why.

## Batches

`sendMailBatch` uses Resend's batch endpoint. It takes no attachments, so mail with inline images goes singly. Resend
refuses a whole batch for one bad address, so a 400 or 422 is sent again one at a time. Merch supplier mail stays one per
supplier (each is claimed and undone separately), and the daily holding notice is one call per shelter.

## The day's count

No table or column was allowed. Each send's answer carries `x-resend-daily-quota`, the whole account's use that day. It is
kept as one row of `scheduled_writer_runs` (job `mail-quota`, which no tile watches). So the figure is as fresh as this
database's last send, and the tile says so. A live read was rejected: the key is send-only and Resend documents no
endpoint for the count.
