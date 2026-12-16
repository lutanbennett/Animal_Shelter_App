# medical_inbox: the table that holds a medical document between arriving and being filed (#mdocs t3, 0545)

**Decided by the brief, 2026-12-16.** Schema only: no page, no route, no Worker change.

- **A table of its own, not `bills_inbox`.** A vet report is not a bill, and whoever triages `bills@` must never see a medical record.
- **`resident_id` is nullable and `not_about_one_animal` is an answer.** A bulk invoice has no single animal; a check forbids saying both.
- **Nothing expires.** A row leaves the queue only by being filed (`filed_at`, `filed_to_type`, `filed_to_id`, all or none) or set aside by a person.
- **Idempotent on `(shelter_id, email_message_id)`**, `<Message-ID>#<n>` per attachment, as 0544.
- **Document-first:** the file is kept (`drive_file_id`), apart from `fields`, and `field_origin` records typed or extracted per field. No model is built.
- **Age:** `received_at`, with a partial index over waiting rows, oldest first.
- **Access: Admin and the service role only, on purpose.** Which card may triage is the Director's call (#mdocs t2). No card was invented and no role named. When she answers, a later migration adds that card's policy; until then the feature stream reads through the server. `definer_all` is recorded in the security registry like 0544's.
- **Not done:** how the destinations are written (existing paths, one door), the medical@ handler, the page.
