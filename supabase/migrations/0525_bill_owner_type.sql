-- consumer: none (0526 uses the value in bill_owner_can() and record_attachment())
-- #bdsln step 1, part 1 of 2: the attachment owner type a bill's photos hang on. Layout:
-- docs/decisions/2026-12-12-one-bill-path-layout.md. A file that adds an enum value cannot also use it (the runner wraps each
-- file in one transaction), so 0526 uses it. A --dry-run of 0526 alone reports FAILED for that reason. Re-runnable.

alter type attachment_owner_type add value if not exists 'bill';
