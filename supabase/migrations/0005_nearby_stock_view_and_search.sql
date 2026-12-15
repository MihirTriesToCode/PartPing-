-- 0005: Column-safe public listings view & improved search_nearby_stock RPC

-- 1. Column-safe view exposing listings + org info WITHOUT phone or contact_name
CREATE OR REPLACE VIEW public.public_listings_view AS
SELECT
  l.id AS listing_id,
  l.name AS listing_name,
  l.category,
  l.specs,
  l.quantity,
  l.price,
  l.mode,
  l.updated_at,
  o.id AS org_id,
  o.name AS org_name,
  o.type AS org_type,
  o.industrial_area,
  o.location,
  o.verified
FROM public.listings l
JOIN public.organizations o ON o.id = l.org_id
WHERE l.quantity > 0;

GRANT SELECT ON public.public_listings_view TO anon, authenticated;

-- 2. Improved search_nearby_stock supporting short category tabs (Belts, Valves, Sensors, Electrical)
--    plus optional lat/lng for distance_km calculation.
DROP FUNCTION IF EXISTS public.search_nearby_stock(text, text);

CREATE OR REPLACE FUNCTION public.search_nearby_stock(
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL
)
RETURNS TABLE (
  listing_id uuid,
  listing_name text,
  category text,
  specs jsonb,
  quantity integer,
  price numeric,
  mode text,
  org_id uuid,
  org_name text,
  org_type text,
  industrial_area text,
  verified boolean,
  distance_km double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    v.listing_id,
    v.listing_name,
    v.category,
    v.specs,
    v.quantity,
    v.price,
    v.mode,
    v.org_id,
    v.org_name,
    v.org_type,
    v.industrial_area,
    v.verified,
    CASE
      WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
        round((ST_Distance(v.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) / 1000.0)::numeric, 2)::double precision
      ELSE NULL
    END AS distance_km
  FROM public.public_listings_view v
  WHERE
    (
      p_category IS NULL OR p_category = '' OR
      lower(v.category) = lower(p_category) OR
      lower(v.category) LIKE '%' || lower(p_category) || '%' OR
      (lower(p_category) = 'electrical' AND lower(v.category) LIKE '%switchgear%')
    )
    AND (
      p_query IS NULL OR p_query = '' OR
      lower(v.listing_name) LIKE '%' || lower(p_query) || '%' OR
      lower(v.category) LIKE '%' || lower(p_query) || '%' OR
      lower(v.specs::text) LIKE '%' || lower(p_query) || '%' OR
      lower(v.org_name) LIKE '%' || lower(p_query) || '%' OR
      lower(v.industrial_area) LIKE '%' || lower(p_query) || '%'
    )
  ORDER BY
    distance_km ASC NULLS LAST,
    v.updated_at DESC
  LIMIT 60;
$$;

GRANT EXECUTE ON FUNCTION public.search_nearby_stock(text, text, double precision, double precision) TO anon, authenticated;
