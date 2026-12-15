-- 0007: Request tracking enhancements — declined/accepted response statuses,
-- atomic accept_request_response RPC, get_request_responses RPC, and dealer address/coords.

-- 1. Allow 'accepted' and 'declined' on responses.status
ALTER TABLE public.responses
  DROP CONSTRAINT IF EXISTS responses_status_check;

ALTER TABLE public.responses
  ADD CONSTRAINT responses_status_check
  CHECK (status IN ('have_it', 'cant_help', 'accepted', 'declined'));

-- 2. RPC: Fetch responses for a request with responder org_name, area, and distance_km
--    (keeps phone/address hidden until request is accepted).
CREATE OR REPLACE FUNCTION public.get_request_responses(p_request_id uuid)
RETURNS TABLE (
  id uuid,
  request_id uuid,
  org_id uuid,
  org_name text,
  industrial_area text,
  distance_km double precision,
  status text,
  price numeric,
  quantity integer,
  mode text,
  eta_minutes integer,
  note text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    resp.id,
    resp.request_id,
    resp.org_id,
    resp_org.name AS org_name,
    resp_org.industrial_area,
    round((ST_Distance(req_org.location, resp_org.location) / 1000.0)::numeric, 2)::double precision AS distance_km,
    resp.status,
    resp.price,
    resp.quantity,
    resp.mode,
    resp.eta_minutes,
    resp.note,
    resp.created_at
  FROM public.responses resp
  JOIN public.requests r
    ON r.id = resp.request_id
  JOIN public.organizations req_org
    ON req_org.id = r.requester_org_id
  JOIN public.organizations resp_org
    ON resp_org.id = resp.org_id
  WHERE resp.request_id = p_request_id
    AND (
      req_org.owner_id = auth.uid()
      OR resp_org.owner_id = auth.uid()
    )
  ORDER BY
    CASE resp.status
      WHEN 'accepted' THEN 0
      WHEN 'have_it' THEN 1
      WHEN 'declined' THEN 2
      ELSE 3
    END ASC,
    resp.eta_minutes ASC NULLS LAST,
    resp.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_request_responses(uuid) TO authenticated;

-- 3. Atomic RPC: Accept one response, mark others declined, set request status = 'accepted'
CREATE OR REPLACE FUNCTION public.accept_request_response(
  p_request_id uuid,
  p_response_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_owner boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.requests r
    JOIN public.organizations o ON o.id = r.requester_org_id
    WHERE r.id = p_request_id
      AND o.owner_id = auth.uid()
      AND r.status = 'open'
  ) INTO v_is_owner;

  IF NOT v_is_owner THEN
    RAISE EXCEPTION 'Not authorized or request is not open.';
  END IF;

  UPDATE public.requests
  SET status = 'accepted',
      accepted_response_id = p_response_id
  WHERE id = p_request_id;

  UPDATE public.responses
  SET status = CASE
    WHEN id = p_response_id THEN 'accepted'
    ELSE 'declined'
  END
  WHERE request_id = p_request_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_request_response(uuid, uuid) TO authenticated;

-- 4. Update get_accepted_contacts to also return dealer address + lat/lng for map pin
DROP FUNCTION IF EXISTS public.get_accepted_contacts(uuid);

CREATE OR REPLACE FUNCTION public.get_accepted_contacts(p_request_id uuid)
RETURNS TABLE (
  requester_org_name text,
  requester_contact_name text,
  requester_phone text,
  responder_org_name text,
  responder_contact_name text,
  responder_phone text,
  responder_address text,
  responder_industrial_area text,
  responder_lat double precision,
  responder_lng double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    req_org.name AS requester_org_name,
    req_org.contact_name AS requester_contact_name,
    req_org.phone AS requester_phone,
    resp_org.name AS responder_org_name,
    resp_org.contact_name AS responder_contact_name,
    resp_org.phone AS responder_phone,
    resp_org.address AS responder_address,
    resp_org.industrial_area AS responder_industrial_area,
    ST_Y(resp_org.location::geometry) AS responder_lat,
    ST_X(resp_org.location::geometry) AS responder_lng
  FROM public.requests r
  JOIN public.organizations req_org
    ON req_org.id = r.requester_org_id
  JOIN public.responses resp
    ON resp.id = r.accepted_response_id
  JOIN public.organizations resp_org
    ON resp_org.id = resp.org_id
  WHERE r.id = p_request_id
    AND r.status IN ('accepted', 'fulfilled')
    AND (
      req_org.owner_id = auth.uid()
      OR resp_org.owner_id = auth.uid()
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_accepted_contacts(uuid) TO authenticated;
