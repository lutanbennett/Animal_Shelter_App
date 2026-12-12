# Record, review, finalise or reject (#bdsln step 3)

2026-12-13. Migration `0529`, proven by `supabase/harness/0529_bill_review_harness.sql` on dev.

- **New activity `bills.record`, new card `record_bill`.** A recorder writes `bills_inbox` only. The queue opens for
  `bills.record` or `bills.all`; the older delivery, visit, job, utility and general activities no longer open it.
- **A recorder sees only their own cards**, a Bills card holder sees all.
- **`finalise_bill_card()` saves the bill, moves the photos and stamps the card in one transaction.** `reject_bill_card()`
  needs a reason. A card is deleted only when its photo never uploaded.
- **Card photo rules are arms inside the existing permissive policies on `attachments`, not restrictive policies.** The
  public views run as `rls_definer`, a member of `authenticated`: a permissive policy is folded away by `definer_all`, a
  restrictive one is not, and anonymous reads then fail with "permission denied for function has_permission". The first
  version of 0529 did that on the shared dev database; it was dropped, rewritten and re-applied.
- **Matching a card to a delivery, visit or job is gone**, with "Record a new delivery from this bill". A card ends as a
  bill or a rejection. Lines can name an animal or a job; goods received are step 4.
- **The upload centre offers one receipt type** (`general_bill`, relabelled).
- **`bills_inbox.prefill` is still unread**, left for image recognition.
