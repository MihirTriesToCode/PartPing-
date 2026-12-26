-- ============================================================================
-- 0012_hardening.sql
-- Fixes found in review of 0010/0011. Apply AFTER 0011, and only after the app
-- code patch (/api/reach uses the service client) is deployed.
-- ============================================================================

-- 1. orders: the raw table exposes BOTH codes (dropoff_code, collect_code) to
--    BOTH parties through direct REST reads. The get_order() RPC already returns
--    only the caller's own code, so remove direct reads entirely.
--    (request_events' policy read orders, so move that check into a definer helper.)
CREATE OR REPLACE FUNCTION public.is_request_party(p_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM public.requests r
      WHERE r.id = p_request_id
        AND r.requester_org_id = public.current_org_id()
    )
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.request_id = p_request_id
        AND o.supplier_org_id = public.current_org_id()
    );
$$;

REVOKE ALL ON FUNCTION public.is_request_party(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_request_party(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "request_events_select_owner" ON public.request_events;
DROP POLICY IF EXISTS "request_events_select_party" ON public.request_events;
CREATE POLICY "request_events_select_party"
  ON public.request_events
  FOR SELECT
  TO authenticated
  USING (public.is_request_party(request_id));

DROP POLICY IF EXISTS "orders_select_party" ON public.orders;
REVOKE ALL ON TABLE public.orders FROM anon, authenticated;
GRANT ALL ON TABLE public.orders TO service_role;

-- 2. get_request_reach was callable by anyone through the REST API (no rate
--    limit) and counted STOCK holders. Combined with a 1 km radius and a
--    coordinate grid it let a competitor map who stocks what. Make it
--    organisation-count based (no stock, no query dependence), snap the radius
--    to 5/10/25 km, and make it server-only (called from /api/reach).
CREATE OR REPLACE FUNCTION public.get_request_reach(
  p_category text,
  p_lat double precision,
  p_lng double precision,
  p_radius numeric DEFAULT 10,
  p_query text DEFAULT NULL
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(
      ST_MakePoint(
        round(p_lng::numeric, 2)::double precision,
        round(p_lat::numeric, 2)::double precision
      ),
      4326
    )::geography AS pt
  ),
  cnt AS (
    SELECT COUNT(*)::integer AS n
    FROM origin
    JOIN public.organizations o
      ON ST_DWithin(
        o.location,
        origin.pt,
        (CASE
           WHEN COALESCE(p_radius, 10) <= 5 THEN 5
           WHEN COALESCE(p_radius, 10) <= 10 THEN 10
           ELSE 25
         END * 1000.0)::double precision
      )
  )
  SELECT CASE
    WHEN n = 0 THEN 'none'
    WHEN n < 3 THEN 'few'
    ELSE 'several'
  END
  FROM cnt;
$$;

REVOKE ALL ON FUNCTION public.get_request_reach(text, double precision, double precision, numeric, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_request_reach(text, double precision, double precision, numeric, text)
  TO service_role;

-- 3. Radius triangulation: with a free 1-50 km radius, a buyer could post several
--    requests (radius 1, 2, 3 ...) and see which supplier answers which, defeating
--    the distance bands. Snap every request radius to the same 5/10/25 km steps.
CREATE OR REPLACE FUNCTION public.snap_request_radius()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.radius_km := CASE
    WHEN NEW.radius_km IS NULL OR NEW.radius_km <= 5 THEN 5
    WHEN NEW.radius_km <= 10 THEN 10
    ELSE 25
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_requests_snap_radius ON public.requests;
CREATE TRIGGER trg_requests_snap_radius
  BEFORE INSERT ON public.requests
  FOR EACH ROW
  EXECUTE FUNCTION public.snap_request_radius();

-- 4. Guests upload through /api/photo/upload (server, validated, re-encoded).
--    The direct anonymous INSERT policy on the drafts bucket is no longer needed
--    and lets anyone dump arbitrary files into storage.
DROP POLICY IF EXISTS "drafts_anon_insert" ON storage.objects;

NOTIFY pgrst, 'reload schema';
