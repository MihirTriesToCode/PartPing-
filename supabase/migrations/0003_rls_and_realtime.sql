-- Enable Row Level Security on every table
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;

-- Helper to check whether the current authenticated user owns an organization
CREATE OR REPLACE FUNCTION public.is_org_owner(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations o
    WHERE o.id = target_org_id
      AND o.owner_id = auth.uid()
  );
$$;

-- Helper to check whether the current authenticated user owns the requester org of a request
CREATE OR REPLACE FUNCTION public.is_request_owner(target_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.requests r
    JOIN public.organizations o ON o.id = r.requester_org_id
    WHERE r.id = target_request_id
      AND o.owner_id = auth.uid()
  );
$$;

-- Helper to check whether the current authenticated user owns an org targeted by a request
CREATE OR REPLACE FUNCTION public.is_request_target(target_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.request_targets rt
    JOIN public.organizations o ON o.id = rt.org_id
    WHERE rt.request_id = target_request_id
      AND o.owner_id = auth.uid()
  );
$$;

-- ============================================================================
-- ORGANIZATIONS: readable by authenticated users; editable only by owner
-- ============================================================================
DROP POLICY IF EXISTS "organizations_select_authenticated" ON public.organizations;
CREATE POLICY "organizations_select_authenticated"
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "organizations_insert_owner" ON public.organizations;
CREATE POLICY "organizations_insert_owner"
  ON public.organizations
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "organizations_update_owner" ON public.organizations;
CREATE POLICY "organizations_update_owner"
  ON public.organizations
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "organizations_delete_owner" ON public.organizations;
CREATE POLICY "organizations_delete_owner"
  ON public.organizations
  FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- ============================================================================
-- LISTINGS: readable by authenticated users; editable only by owning org
-- ============================================================================
DROP POLICY IF EXISTS "listings_select_authenticated" ON public.listings;
CREATE POLICY "listings_select_authenticated"
  ON public.listings
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "listings_insert_owner" ON public.listings;
CREATE POLICY "listings_insert_owner"
  ON public.listings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_org_owner(org_id));

DROP POLICY IF EXISTS "listings_update_owner" ON public.listings;
CREATE POLICY "listings_update_owner"
  ON public.listings
  FOR UPDATE
  TO authenticated
  USING (public.is_org_owner(org_id))
  WITH CHECK (public.is_org_owner(org_id));

DROP POLICY IF EXISTS "listings_delete_owner" ON public.listings;
CREATE POLICY "listings_delete_owner"
  ON public.listings
  FOR DELETE
  TO authenticated
  USING (public.is_org_owner(org_id));

-- ============================================================================
-- REQUESTS: visible to requester and to orgs in request_targets
-- ============================================================================
DROP POLICY IF EXISTS "requests_select_requester_or_target" ON public.requests;
CREATE POLICY "requests_select_requester_or_target"
  ON public.requests
  FOR SELECT
  TO authenticated
  USING (
    public.is_org_owner(requester_org_id)
    OR public.is_request_target(id)
  );

DROP POLICY IF EXISTS "requests_insert_requester" ON public.requests;
CREATE POLICY "requests_insert_requester"
  ON public.requests
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_org_owner(requester_org_id));

DROP POLICY IF EXISTS "requests_update_requester" ON public.requests;
CREATE POLICY "requests_update_requester"
  ON public.requests
  FOR UPDATE
  TO authenticated
  USING (public.is_org_owner(requester_org_id))
  WITH CHECK (public.is_org_owner(requester_org_id));

DROP POLICY IF EXISTS "requests_delete_requester" ON public.requests;
CREATE POLICY "requests_delete_requester"
  ON public.requests
  FOR DELETE
  TO authenticated
  USING (public.is_org_owner(requester_org_id));

-- ============================================================================
-- REQUEST_TARGETS: visible to requester org and the targeted org
-- ============================================================================
DROP POLICY IF EXISTS "request_targets_select_requester_or_target" ON public.request_targets;
CREATE POLICY "request_targets_select_requester_or_target"
  ON public.request_targets
  FOR SELECT
  TO authenticated
  USING (
    public.is_org_owner(org_id)
    OR public.is_request_owner(request_id)
  );

DROP POLICY IF EXISTS "request_targets_insert_requester" ON public.request_targets;
CREATE POLICY "request_targets_insert_requester"
  ON public.request_targets
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_request_owner(request_id));

DROP POLICY IF EXISTS "request_targets_update_target_seen" ON public.request_targets;
CREATE POLICY "request_targets_update_target_seen"
  ON public.request_targets
  FOR UPDATE
  TO authenticated
  USING (public.is_org_owner(org_id))
  WITH CHECK (public.is_org_owner(org_id));

DROP POLICY IF EXISTS "request_targets_delete_requester" ON public.request_targets;
CREATE POLICY "request_targets_delete_requester"
  ON public.request_targets
  FOR DELETE
  TO authenticated
  USING (public.is_request_owner(request_id));

-- ============================================================================
-- RESPONSES: visible to requester and the responding org
-- ============================================================================
DROP POLICY IF EXISTS "responses_select_requester_or_responder" ON public.responses;
CREATE POLICY "responses_select_requester_or_responder"
  ON public.responses
  FOR SELECT
  TO authenticated
  USING (
    public.is_org_owner(org_id)
    OR public.is_request_owner(request_id)
  );

DROP POLICY IF EXISTS "responses_insert_targeted_org" ON public.responses;
CREATE POLICY "responses_insert_targeted_org"
  ON public.responses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_org_owner(org_id)
    AND EXISTS (
      SELECT 1
      FROM public.request_targets rt
      WHERE rt.request_id = responses.request_id
        AND rt.org_id = responses.org_id
    )
  );

DROP POLICY IF EXISTS "responses_update_responder" ON public.responses;
CREATE POLICY "responses_update_responder"
  ON public.responses
  FOR UPDATE
  TO authenticated
  USING (public.is_org_owner(org_id))
  WITH CHECK (public.is_org_owner(org_id));

DROP POLICY IF EXISTS "responses_delete_responder" ON public.responses;
CREATE POLICY "responses_delete_responder"
  ON public.responses
  FOR DELETE
  TO authenticated
  USING (public.is_org_owner(org_id));

-- ============================================================================
-- REALTIME: enable publication for requests, request_targets, responses
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.requests;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'request_targets'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.request_targets;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'responses'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.responses;
  END IF;
END;
$$;
