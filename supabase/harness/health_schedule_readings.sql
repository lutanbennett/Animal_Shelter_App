-- Reading of immunization_next_due's treatment of Deceased/Adopted residents. Ends in rollback; the message is the result.
begin;
do $$
declare n int; d int;
begin
  select count(*) into n from public.immunization_next_due;
  select count(*) into d from public.immunization_next_due x join private.resident_current_state s on s.resident_id = x.resident_id where s.current_status in ('Deceased','Adopted');
  raise exception 'READING: next_due rows=% for_dead_or_adopted=%', n, d;
end $$;
rollback;
