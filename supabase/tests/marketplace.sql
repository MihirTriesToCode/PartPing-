-- Run with psql against an isolated migrated database as its owner.
-- Synthetic data only. Simulate JWT subjects for three organizations.
\set ON_ERROR_STOP on
begin;
do $$
declare
  buyer uuid := gen_random_uuid();
  seller uuid := gen_random_uuid();
  third uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  t uuid := gen_random_uuid();
  item uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  z uuid := gen_random_uuid();
  q public.responses;
  stale timestamptz;
  broadcast uuid := gen_random_uuid();
  protected_table text;
begin
  -- FR-002 / FR-004 / FR-006. Keep 0008's reads, but protect state changes in 0009.
  foreach protected_table in array array['public.requests','public.request_targets','public.responses'] loop
    assert has_table_privilege('authenticated',protected_table,'SELECT');
    assert not has_table_privilege('authenticated',protected_table,'INSERT,UPDATE,DELETE');
    assert not has_table_privilege('anon',protected_table,'INSERT,UPDATE,DELETE');
  end loop;
  assert has_column_privilege('authenticated','public.request_targets','seen_at','UPDATE');
  assert not has_column_privilege('authenticated','public.request_targets','org_id','UPDATE');
  assert has_column_privilege('authenticated','public.organizations','phone','UPDATE');
  assert not has_column_privilege('authenticated','public.organizations','verified','INSERT,UPDATE');
  assert not has_column_privilege('authenticated','public.organizations','owner_id','UPDATE');
  assert has_table_privilege('anon','public.listings','SELECT');
  assert has_table_privilege('authenticated','public.listings','INSERT');
  assert has_function_privilege('authenticated','public.send_ping(uuid,uuid,jsonb,uuid)','EXECUTE');
  assert not has_function_privilege('anon','public.send_ping(uuid,uuid,jsonb,uuid)','EXECUTE');
  assert not has_function_privilege('authenticated','public.contact_details_v7(uuid)','EXECUTE');

  insert into auth.users(id) values (buyer),(seller),(third);
  insert into public.organizations(id,owner_id,name,type,industrial_area,location)
    values (b,buyer,'Buyer','factory','Hingna','SRID=4326;POINT(79 21)'),
           (s,seller,'Seller','dealer','Hingna','SRID=4326;POINT(79 21)'),
           (t,third,'Other','factory','Hingna','SRID=4326;POINT(79 21)');
  insert into public.listings(id,org_id,name,category,quantity) values (item,s,'Test A','Bearings',1);
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  perform public.send_ping(a,b,'{"quantity":1,"urgency":"today"}',item);
  perform public.send_ping(a,b,'{"quantity":1,"urgency":"today"}',item);
  perform public.send_ping(broadcast,b,'{"title":"Test A","category":"Bearings","urgency":"critical","specs":{},"quantity":1}',null);
  assert exists(select from public.request_targets where request_id=broadcast and org_id=s);
  assert not exists(select from public.request_targets where request_id=broadcast and org_id=b);
  perform public.close_ping(broadcast,'open','cancelled');
  assert (select count(*)=1 and bool_and(org_id=s) from public.request_targets where request_id=a);
  assert not exists (select from public.get_accepted_contacts(a));
  perform set_config('request.jwt.claim.sub',third::text,true);
  perform public.send_ping(z,t,'{"quantity":1,"urgency":"today"}',item);
  perform set_config('request.jwt.claim.sub',seller::text,true);
  begin
    perform public.send_ping(gen_random_uuid(),s,'{"quantity":1,"urgency":"today"}',item);
    raise exception 'Self request succeeded';
  exception when check_violation then null;
  end;
  perform public.reply_to_ping(a,s,'have_it','delivery',400,'sell',30,null,true);
  perform public.reply_to_ping(z,s,'have_it','pickup',395,'sell',10,null,true);
  select * into strict q from public.responses where request_id=a;
  stale := q.created_at;
  perform public.reply_to_ping(a,s,'have_it','delivery',420,'sell',35,null,true);
  select * into strict q from public.responses where request_id=a;
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  begin
    perform public.accept_request_response(a,q.id,stale,true);
    raise exception 'Accepted old quote';
  exception when check_violation then null;
  end;
  assert (select fulfillment='delivery' from public.get_request_responses(a));
  perform public.accept_request_response(a,q.id,q.created_at,true);
  assert (select quantity=0 from public.listings where id=item);
  assert exists (select from public.get_accepted_contacts(a));
  perform set_config('request.jwt.claim.sub',third::text,true);
  assert not exists (select from public.get_accepted_contacts(a));
  begin
    perform public.accept_request_response(z,q.id,q.created_at,true);
    raise exception 'Accepted unrelated quote';
  exception when check_violation then null;
  end;
  select * into strict q from public.responses where request_id=z;
  begin
    perform public.accept_request_response(z,q.id,q.created_at,true);
    raise exception 'Oversold listing';
  exception when check_violation then null;
  end;
  assert (select status='open' from public.requests where id=z);
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  perform public.close_ping(a,'accepted','fulfilled');
  assert not exists (select from public.get_accepted_contacts(a));
end $$;
rollback;
