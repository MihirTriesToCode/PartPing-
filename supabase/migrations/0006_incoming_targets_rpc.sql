-- 0006: RPC to fetch incoming targeted requests for an org with PostGIS distance_km,
-- photo_url, specs, urgency, and existing response status (omitting requester phone/contact).

CREATE OR REPLACE FUNCTION public.get_incoming_targets(p_org_id uuid)
RETURNS TABLE (
  target_id uuid,
  request_id uuid,
  match_reason text,
  seen_at timestamptz,
  target_created_at timestamptz,
  title text,
  category text,
  specs jsonb,
  quantity integer,
  urgency text,
  photo_url text,
  status text,
  request_created_at timestamptz,
  requester_area text,
  distance_km double precision,
  my_response_status text,
  my_response_price numeric,
  my_response_eta integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rt.id AS target_id,
    r.id AS request_id,
    rt.match_reason,
    rt.seen_at,
    rt.created_at AS target_created_at,
    r.title,
    r.category,
    r.specs,
    r.quantity,
    r.urgency,
    r.photo_url,
    r.status,
    r.created_at AS request_created_at,
    req_org.industrial_area AS requester_area,
    round((ST_Distance(my_org.location, req_org.location) / 1000.0)::numeric, 2)::double precision AS distance_km,
    resp.status AS my_response_status,
    resp.price AS my_response_price,
    resp.eta_minutes AS my_response_eta
  FROM public.request_targets rt
  JOIN public.organizations my_org
    ON my_org.id = rt.org_id
  JOIN public.requests r
    ON r.id = rt.request_id
  JOIN public.organizations req_org
    ON req_org.id = r.requester_org_id
  LEFT JOIN public.responses resp
    ON resp.request_id = r.id
   AND resp.org_id = rt.org_id
  WHERE rt.org_id = p_org_id
    AND my_org.owner_id = auth.uid()
  ORDER BY
    CASE r.urgency
      WHEN 'critical' THEN 0
      WHEN 'today' THEN 1
      ELSE 2
    END ASC,
    r.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_incoming_targets(uuid) TO authenticated;
