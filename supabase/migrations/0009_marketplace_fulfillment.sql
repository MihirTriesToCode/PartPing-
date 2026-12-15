-- One workflow for direct listing inquiries and local broadcasts.
-- Keep the original listing ID even when the listing is removed. Acceptance
-- must fail then, rather than silently turning into an untracked allocation.
alter table public.requests add column listing_id uuid;
alter table public.responses add column fulfillment text
  check (fulfillment in ('pickup','delivery'));

-- Commands below are the only client write paths for these state machines.
revoke insert, update, delete on public.requests, public.responses, public.request_targets
  from public, anon, authenticated;
grant update (seen_at) on public.request_targets to authenticated;
drop policy "organizations_select_authenticated" on public.organizations;
create policy organizations_select_own on public.organizations for select to authenticated
  using (owner_id = auth.uid());
revoke insert, update, delete on public.organizations from public, anon, authenticated;
grant insert (owner_id,name,contact_name,type,phone,industrial_area,location,address),
      update (name,contact_name,type,phone,industrial_area,location,address)
  on public.organizations to authenticated;
revoke select on public.public_listings_view from public, anon, authenticated;
revoke execute on function public.find_nearby_orgs(uuid) from public, anon, authenticated;

create function public.send_ping(p_id uuid, p_org uuid, p_draft jsonb, p_listing uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  item public.listings;
  qty int := (p_draft->>'quantity')::int;
  radius numeric := coalesce((p_draft->>'radius_km')::numeric,10);
  previous public.requests;
begin
  if not public.is_org_owner(p_org) then raise insufficient_privilege; end if;
  if qty is null or qty < 1 or radius not between 1 and 50 then
    raise check_violation using message='Invalid quantity or radius.';
  end if;

  -- A retry of the same submission must not notify suppliers twice.
  perform 1 from public.organizations where id=p_org for update;
  select * into previous from public.requests where id=p_id;
  if found then
    if previous.requester_org_id=p_org and previous.listing_id is not distinct from p_listing
       and previous.quantity=qty and previous.urgency=p_draft->>'urgency'
       and (p_listing is not null or (previous.title=btrim(p_draft->>'title')
         and previous.specs=p_draft->'specs' and previous.radius_km=radius
         and previous.category=p_draft->>'category'
         and previous.photo_url is not distinct from (p_draft->>'photo_url'))) then
      return p_id;
    end if;
    raise check_violation using message='Submission changed. Check My requests first.';
  end if;

  if p_listing is not null then
    select * into item from public.listings where id=p_listing for share;
    if not found or item.org_id=p_org or item.quantity < qty
       or not exists (select from public.organizations where id=item.org_id and owner_id is not null and owner_id<>auth.uid()) then
      raise check_violation using message='This supplier or quantity is unavailable. Refresh stock or send a nearby ping.';
    end if;
    insert into public.requests(id,requester_org_id,listing_id,title,category,specs,quantity,urgency)
      values(p_id,p_org,item.id,item.name,item.category,item.specs,qty,p_draft->>'urgency');
    insert into public.request_targets(request_id,org_id,match_reason)
      values(p_id,item.org_id,'stock_match');
  else
    if nullif(btrim(p_draft->>'title'),'') is null or nullif(btrim(p_draft->>'category'),'') is null
       or jsonb_typeof(p_draft->'specs') is distinct from 'object' then
      raise check_violation using message='Enter the part and specifications.';
    end if;
    insert into public.requests(id,requester_org_id,title,category,specs,quantity,urgency,
      radius_km,photo_url,ai_extracted)
      values(p_id,p_org,btrim(p_draft->>'title'),p_draft->>'category',p_draft->'specs',
        qty,p_draft->>'urgency',radius,p_draft->>'photo_url',p_draft->'ai_extracted');
    insert into public.request_targets(request_id,org_id,match_reason)
      select p_id, nearby.org_id, coalesce(nearby.match_reason,'category')
      from public.find_nearby_orgs(p_id) nearby
      join public.organizations o on o.id=nearby.org_id
      where o.owner_id is not null and o.owner_id<>auth.uid()
      order by case nearby.match_reason when 'stock_match' then 1 when 'category' then 2 else 3 end,
        nearby.distance_km, nearby.org_id limit 15;
  end if;
  return p_id;
end $$;

create function public.reply_to_ping(p_request uuid, p_org uuid, p_status text,
  p_method text, p_price numeric, p_mode text, p_eta integer, p_note text, p_checked boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  job public.requests;
begin
  if not public.is_org_owner(p_org) or not exists (
    select from public.request_targets where request_id=p_request and org_id=p_org
  ) then raise insufficient_privilege; end if;
  select * into job from public.requests where id=p_request for update;
  if not found or job.status<>'open' or public.is_org_owner(job.requester_org_id) then
    raise check_violation using message='This request is no longer open.';
  end if;
  if p_status='cant_help' then
    p_method:=null; p_price:=null; p_mode:=null; p_eta:=null; p_note:=null;
  elsif p_status is distinct from 'have_it' or p_checked is not true
      or p_method is null or p_mode is null or p_price<0 or p_eta is null
      or p_eta not between 1 and 10080 or length(p_note)>300 then
    raise check_violation using message='Check the full batch and quote details.';
  end if;
  insert into public.responses(request_id,org_id,status,price,quantity,mode,eta_minutes,note,fulfillment,created_at)
    values(p_request,p_org,p_status,p_price,case when p_status='have_it' then job.quantity end,
      p_mode,p_eta,p_note,p_method,clock_timestamp())
  on conflict (request_id,org_id) do update set
    status=excluded.status,price=excluded.price,quantity=excluded.quantity,mode=excluded.mode,
    eta_minutes=excluded.eta_minutes,note=excluded.note,fulfillment=excluded.fulfillment,created_at=excluded.created_at;
end $$;

drop function public.accept_request_response(uuid,uuid);
create function public.accept_request_response(p_request_id uuid, p_response_id uuid,
  p_quoted_at timestamptz, p_reviewed boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  job public.requests;
  quote public.responses;
begin
  if not public.is_request_owner(p_request_id) then raise insufficient_privilege; end if;
  select * into job from public.requests where id=p_request_id for update;
  if job.status<>'open' or p_reviewed is not true then
    raise check_violation using message='Review the current open request first.';
  end if;
  select r.* into quote from public.responses r
    join public.request_targets rt on rt.request_id=r.request_id and rt.org_id=r.org_id
    where r.id=p_response_id and r.request_id=job.id and r.status='have_it'
      and r.quantity=job.quantity and r.fulfillment is not null and r.created_at=p_quoted_at
      and not public.is_org_owner(r.org_id);
  if not found then
    raise check_violation using message='Quote changed or unavailable. Refresh and review it again.';
  end if;
  if job.listing_id is not null then
    update public.listings set quantity=quantity-job.quantity
      where id=job.listing_id and org_id=quote.org_id and quantity>=job.quantity
        and name=job.title and category=job.category and specs=job.specs;
    if not found then
      raise check_violation using message='Listing changed or stock depleted. Please request a fresh quote.';
    end if;
  end if;
  update public.requests set status='accepted',accepted_response_id=quote.id where id=job.id;
  update public.responses set status=case when id=quote.id then 'accepted' else 'declined' end
    where request_id=job.id and status='have_it';
end $$;

create function public.close_ping(p_request uuid, p_expected text, p_result text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_request_owner(p_request) then raise insufficient_privilege; end if;
  update public.requests set status=p_result
    where id=p_request and status=p_expected and (
      (status='open' and p_result='cancelled') or
      (status='accepted' and p_result='fulfilled')
    );
  if not found then raise check_violation using message='Request changed. Refresh before continuing.'; end if;
end $$;

-- Keep the distance calculation from 0007. Limit the contact projection to a
-- current agreement whose selected quote really belongs to this request.
alter function public.get_request_responses(uuid) rename to response_details_v7;
revoke all on function public.response_details_v7(uuid) from public, anon, authenticated;
create function public.get_request_responses(p_request_id uuid)
returns table(id uuid,request_id uuid,org_id uuid,org_name text,industrial_area text,
  distance_km double precision,status text,price numeric,quantity integer,mode text,
  eta_minutes integer,note text,created_at timestamptz,fulfillment text)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.*,r.fulfillment from public.response_details_v7(p_request_id) v
  join public.responses r on r.id=v.id
  order by (v.status='accepted') desc, (v.status='have_it') desc, v.eta_minutes, v.created_at desc;
$$;

alter function public.get_accepted_contacts(uuid) rename to contact_details_v7;
revoke all on function public.contact_details_v7(uuid) from public, anon, authenticated;
create function public.get_accepted_contacts(p_request_id uuid)
returns table(requester_org_name text,requester_contact_name text,requester_phone text,
  responder_org_name text,responder_contact_name text,responder_phone text,
  responder_address text,responder_industrial_area text,responder_lat double precision,responder_lng double precision)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.* from public.contact_details_v7(p_request_id) c
  where exists (select from public.requests j join public.responses r on r.id=j.accepted_response_id
    where j.id=p_request_id and j.status='accepted' and r.request_id=j.id and r.status='accepted');
$$;

revoke execute on function public.send_ping, public.reply_to_ping, public.accept_request_response,
  public.close_ping, public.get_request_responses, public.get_accepted_contacts from public, anon;
grant execute on function public.send_ping, public.reply_to_ping, public.accept_request_response,
  public.close_ping, public.get_request_responses, public.get_accepted_contacts to authenticated;
