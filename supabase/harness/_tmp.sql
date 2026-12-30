begin;
do $$ begin raise exception 'HARNESS OK % // % // % // %', pg_get_viewdef('private.resident_current_state'::regclass, true), (select reloptions from pg_class where oid='private.resident_current_state'::regclass), pg_get_viewdef('private.current_placement'::regclass, true), (select reloptions from pg_class where oid='private.current_placement'::regclass); end $$;
rollback;
