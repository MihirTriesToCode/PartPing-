-- 0008: Fix preview_nearby_stock to match category aliases and tokenized title
-- similarity (aligned with find_nearby_orgs), instead of exact full-string match.

CREATE OR REPLACE FUNCTION public.preview_nearby_stock(
  p_lat double precision,
  p_lng double precision,
  p_category text DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_radius_km numeric DEFAULT 10
)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography AS pt
  ),
  tokens AS (
    SELECT DISTINCT tok
    FROM regexp_split_to_table(lower(COALESCE(p_title, '')), '[^a-z0-9]+') AS tok
    WHERE length(tok) >= 3
  )
  SELECT COUNT(DISTINCT o.id)::integer
  FROM origin
  JOIN public.organizations o
    ON ST_DWithin(o.location, origin.pt, (p_radius_km * 1000.0)::double precision)
  JOIN public.listings l
    ON l.org_id = o.id
   AND l.quantity > 0
  WHERE
    (
      p_category IS NOT NULL AND p_category <> '' AND (
        lower(l.category) = lower(p_category)
        OR lower(l.category) LIKE '%' || lower(p_category) || '%'
        OR (lower(p_category) = 'electrical' AND lower(l.category) LIKE '%switchgear%')
      )
    )
    OR EXISTS (
      SELECT 1
      FROM tokens t
      WHERE lower(l.name) LIKE '%' || t.tok || '%'
         OR lower(l.specs::text) LIKE '%' || t.tok || '%'
    );
$$;

GRANT EXECUTE ON FUNCTION public.preview_nearby_stock(double precision, double precision, text, text, numeric) TO anon, authenticated;
