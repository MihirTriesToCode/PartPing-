-- ============================================================================
-- 0011_contract.sql
-- CONTRACT phase: drop superseded RPCs, views, unused helper functions, and
-- remove full-row responses from the supabase_realtime publication.
-- Apply ONLY after the client has been deployed on 0010_double_blind.sql.
-- ============================================================================

-- 1. Drop superseded public view
DROP VIEW IF EXISTS public.public_listings_view;

-- 2. Drop superseded RPCs
DROP FUNCTION IF EXISTS public.find_nearby_orgs(uuid);
DROP FUNCTION IF EXISTS public.get_incoming_targets(uuid);
DROP FUNCTION IF EXISTS public.get_request_responses(uuid);
DROP FUNCTION IF EXISTS public.get_accepted_contacts(uuid);
DROP FUNCTION IF EXISTS public.accept_request_response(uuid, uuid);
DROP FUNCTION IF EXISTS public.search_nearby_stock(text, text, double precision, double precision);
DROP FUNCTION IF EXISTS public.search_nearby_stock(text, text);
DROP FUNCTION IF EXISTS public.preview_nearby_stock(double precision, double precision, text, text, numeric);

-- 3. Drop legacy RLS helper functions (0010 policies use current_org_id())

DROP FUNCTION IF EXISTS public.is_request_owner(uuid);
DROP FUNCTION IF EXISTS public.is_request_target(uuid);

-- 4. Ensure no legacy permissive policies remain
DROP POLICY IF EXISTS "organizations_select_authenticated" ON public.organizations;
DROP POLICY IF EXISTS "listings_select_public" ON public.listings;
DROP POLICY IF EXISTS "listings_select_authenticated" ON public.listings;
DROP POLICY IF EXISTS "requests_select_requester_or_target" ON public.requests;
DROP POLICY IF EXISTS "request_targets_select_requester_or_target" ON public.request_targets;
DROP POLICY IF EXISTS "responses_select_requester_or_responder" ON public.responses;
DROP POLICY IF EXISTS "drafts_public_select" ON storage.objects;

-- 5. Remove full-row responses from supabase_realtime (clients use request_events)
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

-- 6. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
