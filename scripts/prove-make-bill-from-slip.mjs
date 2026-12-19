#!/usr/bin/env node
/**
 * Proves 0582 (#slgap t4), keeping nothing: one `begin ... rollback`, each claim a `raise exception`.
 *   node scripts/prove-make-bill-from-slip.mjs        # test (dev) project
 * 1 the 0574 trigger still refuses finalise_bill_card() on a slip (bill.slip_never_a_bill)
 * 2 make_bill_from_slip() makes the bill, files the card's photo as payment_slip, stamps the card
 * 3 a second call on the same card is refused in words (bill.card_done) and no second bill exists
 * 4 a failure inside it (no amount) leaves the card, the photo and the bills untouched
 * 5 a login without the Bills card is refused (bill.save_not_allowed)
 * 6 another shelter's card is not found (bill.card_done)
 * 7 a card that is not a slip is refused
 * Logins carry request.jwt.claims with role authenticated and the shelter header, so the per-shelter policies are really in play.
 */
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const ref = projectRef(env);
const harness = `
begin;
do $$
declare
  v_shelter uuid; v_other uuid; v_uid uuid; v_uid2 uuid; v_role uuid; v_role2 uuid; v_card uuid; v_card2 uuid; v_card3 uuid; v_kind uuid;
  v_bill uuid; v_n int; v_msg text; v_lines jsonb; v_hdr jsonb;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  select id into v_other from shelters where id <> v_shelter order by created_at, id limit 1;
  if v_other is null then raise exception 'harness needs a second shelter'; end if;
  select id into v_kind from bill_kinds where shelter_id = v_shelter limit 1;
  if v_kind is null then raise exception 'harness needs a bill kind'; end if;
  v_lines := jsonb_build_array(jsonb_build_object('kind_id', v_kind, 'description', 'x', 'amount', 100));
  v_hdr := jsonb_build_object('amount', 100, 'bill_date', current_date, 'date_precision', 'day', 'no_name_on_receipt', true);

  v_uid := gen_random_uuid(); v_uid2 := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
    (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h0582a@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_uid2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h0582b@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now());
  insert into roles (key, name, kind, shelter_id) values ('h0582_bills', 'h bills', 'custom', v_shelter) returning id into v_role;
  insert into roles (key, name, kind, shelter_id) values ('h0582_none', 'h none', 'custom', v_shelter) returning id into v_role2;
  insert into role_cards (role_id, card, shelter_id) values (v_role, 'bills', v_shelter), (v_role2, 'view_expenses', v_shelter);
  insert into user_roles (user_id, role_id, shelter_id) values (v_uid, v_role, v_shelter), (v_uid2, v_role2, v_shelter);

  insert into bills_inbox (shelter_id, taken_by, is_slip, amount) values (v_shelter, v_uid, true, 100) returning id into v_card;
  insert into bills_inbox (shelter_id, taken_by, is_slip, amount) values (v_shelter, v_uid, true, 100) returning id into v_card2;
  insert into bills_inbox (shelter_id, taken_by, is_slip, amount) values (v_shelter, v_uid, false, 100) returning id into v_card3;
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill_inbox', v_card, 'x-slip-1', 's.jpg', 'bill', v_shelter), ('bill_inbox', v_card2, 'x-slip-2', 's2.jpg', 'bill', v_shelter);

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  execute 'set local role authenticated';

  -- 1
  begin
    perform finalise_bill_card(v_card, v_hdr, v_lines);
    raise exception 'FAIL 1: finalise_bill_card took a slip';
  exception when others then if sqlerrm <> 'bill.slip_never_a_bill' then raise exception 'FAIL 1: got %', sqlerrm; end if; end;
  select count(*) into v_n from bills_inbox where id = v_card and bill_id is null;
  if v_n <> 1 then raise exception 'FAIL 1b: the refused slip was stamped'; end if;

  -- 4 failure inside leaves nothing
  begin
    perform make_bill_from_slip(v_card2, '{"no_name_on_receipt": true}'::jsonb, v_lines);
    raise exception 'FAIL 4: a bill with no amount was made';
  exception when others then if sqlerrm <> 'bill.amount_needed' then raise exception 'FAIL 4: got %', sqlerrm; end if; end;
  select count(*) into v_n from bills_inbox where id = v_card2 and bill_id is null;
  if v_n <> 1 then raise exception 'FAIL 4b: card stamped after a failure'; end if;
  select count(*) into v_n from attachments where owner_id = v_card2 and owner_type::text = 'bill_inbox';
  if v_n <> 1 then raise exception 'FAIL 4c: photo moved after a failure'; end if;

  -- 2
  v_bill := make_bill_from_slip(v_card, v_hdr, v_lines);
  select count(*) into v_n from bills b join bill_lines l on l.bill_id = b.id where b.id = v_bill and b.no_invoice_reason is null;
  if v_n <> 1 then raise exception 'FAIL 2: bill not made as expected (or has a no-invoice reason)'; end if;
  select count(*) into v_n from attachments where owner_type::text = 'bill' and owner_id = v_bill and purpose = 'payment_slip' and drive_file_id = 'x-slip-1';
  if v_n <> 1 then raise exception 'FAIL 2b: slip not filed on the bill as payment_slip'; end if;
  select count(*) into v_n from bills_inbox where id = v_card and bill_id = v_bill;
  if v_n <> 1 then raise exception 'FAIL 2c: card not stamped'; end if;

  -- 3
  select count(*) into v_n from bills where shelter_id = v_shelter;
  begin
    perform make_bill_from_slip(v_card, v_hdr, v_lines);
    raise exception 'FAIL 3: a second press made a second bill';
  exception when others then if sqlerrm <> 'bill.card_done' then raise exception 'FAIL 3: got %', sqlerrm; end if; end;
  if (select count(*) from bills where shelter_id = v_shelter) <> v_n then raise exception 'FAIL 3b: bill count changed'; end if;

  -- 7
  begin
    perform make_bill_from_slip(v_card3, v_hdr, v_lines);
    raise exception 'FAIL 7: a card that is not a slip made a bill here';
  exception when others then if sqlerrm <> 'bill.card_done' then raise exception 'FAIL 7: got %', sqlerrm; end if; end;

  -- 5 no Bills card
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform make_bill_from_slip(v_card2, v_hdr, v_lines);
    raise exception 'FAIL 5: a login without the card made a bill';
  exception when others then if sqlerrm <> 'bill.save_not_allowed' then raise exception 'FAIL 5: got %', sqlerrm; end if; end;

  -- 6 another shelter
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_other)::text, true);
  execute 'set local role authenticated';
  begin
    perform make_bill_from_slip(v_card2, v_hdr, v_lines);
    raise exception 'FAIL 6: another shelter reached this card';
  exception when others then if sqlerrm not in ('bill.card_done', 'bill.save_not_allowed') then raise exception 'FAIL 6: got %', sqlerrm; end if; end;
  raise exception 'PROVEN';
end $$;
rollback;`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: harness }),
});
const text = await res.text();
console.log(text.includes("PROVEN") ? "make-bill-from-slip: all claims proven (rolled back)" : "NOT PROVEN: " + text.slice(0, 700));
await exitWith(text.includes("PROVEN") ? 0 : 1);
