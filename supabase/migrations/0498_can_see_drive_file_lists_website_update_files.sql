-- consumer: src/lib/photos/serve-photo.ts
-- #advid: no photo sent through the anonymous website-update form ever showed on the review screen. The photo route asks
-- can_see_drive_file() about any file that is not public, and it had no case for adoption_update_submission_files (0482),
-- so every one was "not found". This adds one branch.
-- Nothing is widened beyond the rows a login can already read: the function stays security invoker, so the table's own
-- policies decide (resident.adoption_news at read, and the shelter scope, both 0482). No card added, no role named.
-- is_public_drive_file is deliberately untouched: a submission waiting to be vetted is not public.
-- Body is 0380's plus the last branch. Re-runnable.
create or replace function can_see_drive_file(p_drive_file_id text)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1 from attachments where drive_file_id = p_drive_file_id
    union all
    select 1 from project_photos where drive_file_id = p_drive_file_id
    union all
    select 1 from maintenance_photos where drive_file_id = p_drive_file_id
    union all
    select 1 from community_outing_photos where drive_file_id = p_drive_file_id
    union all
    select 1 from shelter_friends where logo_drive_file_id = p_drive_file_id
    union all
    select 1 from medication where label_drive_file_id = p_drive_file_id
    union all
    select 1 from stock_medications where label_drive_file_id = p_drive_file_id
    union all
    select 1 from pending_photos where drive_file_id = p_drive_file_id
    union all
    select 1 from memes where drive_file_id = p_drive_file_id
    union all
    select 1 from reels where drive_file_id = p_drive_file_id
    union all
    select 1 from donation_receipts where drive_file_id = p_drive_file_id
    union all
    select 1 from residents where deceased_summary_drive_file_id = p_drive_file_id
    union all
    select 1 from residents where deceased_index_drive_file_id = p_drive_file_id
    union all
    select 1 from foundation_documents where drive_file_id = p_drive_file_id
    union all
    select 1 from merch_products where photo_drive_file_id = p_drive_file_id
      and (select has_permission('merch.manage', 'edit'))
    union all
    select 1 from adoption_update_submission_files where drive_file_id = p_drive_file_id
  );
$$;

notify pgrst, 'reload schema';
