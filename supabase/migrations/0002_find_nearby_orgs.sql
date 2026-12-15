-- PostGIS spatial matching function for PartPing.
-- Returns organizations within request.radius_km (excluding the requester),
-- ranked by:
--   1. Stock match on listings (name/spec match with quantity > 0)
--   2. Category match on listings (quantity > 0)
--   3. Distance (closest first)

CREATE OR REPLACE FUNCTION public.find_nearby_orgs(request_id uuid)
RETURNS TABLE (
  org_id uuid,
  org_name text,
  org_type text,
  industrial_area text,
  verified boolean,
  distance_km double precision,
  match_reason text,
  matched_listing_id uuid,
  matched_listing_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH req AS (
    SELECT
      r.id,
      r.requester_org_id,
      r.title,
      r.category,
      r.specs,
      r.radius_km,
      requester.location AS origin
    FROM public.requests r
    JOIN public.organizations requester
      ON requester.id = r.requester_org_id
    WHERE r.id = find_nearby_orgs.request_id
  ),
  candidates AS (
    SELECT
      o.id AS org_id,
      o.name AS org_name,
      o.type AS org_type,
      o.industrial_area,
      o.verified,
      (ST_Distance(o.location, req.origin) / 1000.0) AS distance_km,
      best_match.match_tier,
      best_match.match_reason,
      best_match.listing_id AS matched_listing_id,
      best_match.listing_name AS matched_listing_name
    FROM req
    JOIN public.organizations o
      ON o.id <> req.requester_org_id
     AND ST_DWithin(o.location, req.origin, (req.radius_km * 1000.0)::double precision)
    LEFT JOIN LATERAL (
      SELECT
        CASE
          WHEN (
            lower(l.name) LIKE '%' || lower(req.title) || '%'
            OR lower(req.title) LIKE '%' || lower(l.name) || '%'
            OR (
              lower(l.category) = lower(req.category)
              AND req.specs <> '{}'::jsonb
              AND l.specs @> req.specs
            )
          ) THEN 1
          WHEN lower(l.category) = lower(req.category) THEN 2
          ELSE 3
        END AS match_tier,
        CASE
          WHEN (
            lower(l.name) LIKE '%' || lower(req.title) || '%'
            OR lower(req.title) LIKE '%' || lower(l.name) || '%'
            OR (
              lower(l.category) = lower(req.category)
              AND req.specs <> '{}'::jsonb
              AND l.specs @> req.specs
            )
          ) THEN 'stock_match'
          WHEN lower(l.category) = lower(req.category) THEN 'category'
          ELSE NULL
        END AS match_reason,
        l.id AS listing_id,
        l.name AS listing_name
      FROM public.listings l
      WHERE l.org_id = o.id
        AND l.quantity > 0
      ORDER BY match_tier ASC, l.updated_at DESC
      LIMIT 1
    ) best_match ON true
  )
  SELECT
    c.org_id,
    c.org_name,
    c.org_type,
    c.industrial_area,
    c.verified,
    round(c.distance_km::numeric, 2)::double precision AS distance_km,
    c.match_reason,
    c.matched_listing_id,
    c.matched_listing_name
  FROM candidates c
  ORDER BY
    COALESCE(c.match_tier, 3) ASC,
    c.distance_km ASC;
$$;

GRANT EXECUTE ON FUNCTION public.find_nearby_orgs(uuid) TO authenticated, service_role;
