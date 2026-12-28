-- consumer: none
-- #vtmod t3: one vet login at any number of shelters.
--
-- 0125 made a doctor's login unique across the whole system (doctors_user_id_key, renamed with the table by
-- 0172), so a vet could be "the doctor" at only one shelter. The rule is now per shelter: within a shelter a
-- login is still one doctor; each shelter links the same login to its own entry. doctors.shelter_id is not
-- null, so the index has no null gap.
--
-- Who may link a login is unchanged (doctors_guard_login: Admin at aal2). Re-runnable.

create unique index if not exists doctors_shelter_user_id_key
  on doctors (shelter_id, user_id) where user_id is not null;

drop index if exists doctors_user_id_key;

comment on column doctors.user_id is
  'The login that is this doctor, if any. One doctor per login within a shelter (0651); the same login may be a doctor at other shelters. Set only by Admin at aal2.';
