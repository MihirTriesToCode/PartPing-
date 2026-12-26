-- ============================================================================
-- 0013_fix_create_request.sql
-- Apply AFTER 0012. Safe to run more than once.
--
-- 1. create_request() failed on EVERY call with:
--      ERROR: column reference "request_id" is ambiguous
--    because ON CONFLICT (request_id, org_id) clashed with the function's
--    RETURNS TABLE output column "request_id". Fixed by ON CONFLICT DO NOTHING.
--
-- 2. 0011_contract.sql aborts at "DROP FUNCTION is_org_owner" because the
--    listings insert/update/delete policies still use it. In the Supabase SQL
--    editor that aborts (rolls back) the whole script, so the rest of the contract
--    phase may not have been applied. This repeats the rest of it WITHOUT that drop.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_request(
  p_title text,
  p_category text,
  p_specs jsonb DEFAULT '{}'::jsonb,
  p_quantity integer DEFAULT 1,
  p_urgency text DEFAULT 'today',
  p_photo_path text DEFAULT NULL,
  p_radius_km numeric DEFAULT 10,
  p_ai_extracted jsonb DEFAULT NULL
)
RETURNS TABLE (
  request_id uuid,
  public_code text,
  reach_band text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_req_id uuid;
  v_public_code text;
  v_target_count integer;
  v_clean_title text;
  v_clean_specs jsonb;
BEGIN
  v_org_id := public.current_org_id();
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Organization onboarding required before creating a request.';
  END IF;

  v_clean_title := btrim(public.scrub_contact_info(COALESCE(p_title, '')));
  IF v_clean_title = '' THEN
    RAISE EXCEPTION 'Part title is required.';
  END IF;

  v_clean_specs := public.scrub_jsonb_values(COALESCE(p_specs, '{}'::jsonb));

  INSERT INTO public.requests (
    requester_org_id,
    title,
    category,
    specs,
    quantity,
    urgency,
    photo_url,
    radius_km,
    ai_extracted,
    status
  )
  VALUES (
    v_org_id,
    v_clean_title,
    COALESCE(NULLIF(btrim(p_category), ''), 'Other'),
    v_clean_specs,
    GREATEST(1, COALESCE(p_quantity, 1)),
    CASE WHEN p_urgency IN ('critical', 'today', 'this_week') THEN p_urgency ELSE 'today' END,
    NULLIF(btrim(COALESCE(p_photo_path, '')), ''),
    LEAST(50, GREATEST(1, COALESCE(p_radius_km, 10))),
    p_ai_extracted,
    'open'
  )
  RETURNING id, requests.public_code
  INTO v_req_id, v_public_code;

  INSERT INTO public.request_targets (request_id, org_id, match_reason)
  SELECT v_req_id, t.org_id, t.match_reason
  FROM public._rank_targets(v_req_id) AS t
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_target_count = ROW_COUNT;

  RETURN QUERY SELECT
    v_req_id,
    v_public_code,
    CASE
      WHEN v_target_count = 0 THEN 'none'
      WHEN v_target_count <= 2 THEN 'few'
      ELSE 'several'
    END;
END;
$$;

-- 2. Contract phase, minus the is_org_owner drop (still used by listings policies)
DROP VIEW IF EXISTS public.public_listings_view;

DROP FUNCTION IF EXISTS public.find_nearby_orgs(uuid);
DROP FUNCTION IF EXISTS public.get_incoming_targets(uuid);
DROP FUNCTION IF EXISTS public.get_request_responses(uuid);
DROP FUNCTION IF EXISTS public.get_accepted_contacts(uuid);
DROP FUNCTION IF EXISTS public.accept_request_response(uuid, uuid);
DROP FUNCTION IF EXISTS public.search_nearby_stock(text, text, double precision, double precision);
DROP FUNCTION IF EXISTS public.search_nearby_stock(text, text);
DROP FUNCTION IF EXISTS public.preview_nearby_stock(double precision, double precision, text, text, numeric);

DROP FUNCTION IF EXISTS public.is_request_owner(uuid);
DROP FUNCTION IF EXISTS public.is_request_target(uuid);

DROP POLICY IF EXISTS "organizations_select_authenticated" ON public.organizations;
DROP POLICY IF EXISTS "listings_select_public" ON public.listings;
DROP POLICY IF EXISTS "listings_select_authenticated" ON public.listings;
DROP POLICY IF EXISTS "requests_select_requester_or_target" ON public.requests;
DROP POLICY IF EXISTS "request_targets_select_requester_or_target" ON public.request_targets;
DROP POLICY IF EXISTS "responses_select_requester_or_responder" ON public.responses;
DROP POLICY IF EXISTS "drafts_public_select" ON storage.objects;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'responses'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.responses;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
