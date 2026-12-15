-- Allow browsing ownerless example stock, but never present it as a staffed desk.
alter function public.search_nearby_stock(text,text,double precision,double precision)
  rename to stock_search_v5;
revoke all on function public.stock_search_v5 from public, anon, authenticated;
create function public.search_nearby_stock(
  p_query text default null, p_category text default null,
  p_lat double precision default null, p_lng double precision default null
)
returns table (
  listing_id uuid, listing_name text, category text, specs jsonb, quantity integer,
  price numeric, mode text, org_id uuid, org_name text, org_type text,
  industrial_area text, verified boolean, distance_km double precision,
  can_request boolean, updated_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.*, o.owner_id is not null and o.owner_id is distinct from auth.uid(), l.updated_at
  from public.stock_search_v5(p_query,p_category,p_lat,p_lng) v
  join public.organizations o on o.id=v.org_id
  join public.listings l on l.id=v.listing_id
  order by (o.owner_id is not null) desc,v.distance_km nulls last,l.updated_at desc;
$$;
grant execute on function public.search_nearby_stock to anon, authenticated;
