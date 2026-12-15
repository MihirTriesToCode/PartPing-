-- 0004: Lazy auth support, mandatory Indian mobile phone + contact_name,
-- contact reveal on acceptance, anonymous 'drafts' storage bucket, and guest preview RPCs.

-- 1. Add contact_name and accepted_response_id
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS contact_name text;

ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS accepted_response_id uuid REFERENCES public.responses(id) ON DELETE SET NULL;

-- Normalize any existing seeded phone numbers (e.g. +91-98230-11001 -> +919823011001)
UPDATE public.organizations
SET phone = regexp_replace(phone, '[^0-9+]', '', 'g')
WHERE phone IS NOT NULL;

-- Enforce 10-digit Indian mobile format (+91XXXXXXXXXX) when phone is present
ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_phone_indian_mobile_chk;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_phone_indian_mobile_chk
  CHECK (phone IS NULL OR phone ~ '^\+91[6-9][0-9]{9}$');

-- 2. Allow anonymous/public read of non-sensitive stock listings for /nearby-stock
DROP POLICY IF EXISTS "listings_select_authenticated" ON public.listings;
DROP POLICY IF EXISTS "listings_select_public" ON public.listings;
CREATE POLICY "listings_select_public"
  ON public.listings
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3. Guest-safe preview RPC: returns count of nearby orgs likely having the part
--    (does NOT expose phone or contact_name).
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
  )
  SELECT COUNT(DISTINCT o.id)::integer
  FROM origin
  JOIN public.organizations o
    ON ST_DWithin(o.location, origin.pt, (p_radius_km * 1000.0)::double precision)
  JOIN public.listings l
    ON l.org_id = o.id
   AND l.quantity > 0
  WHERE
    (p_category IS NULL OR p_category = '' OR lower(l.category) = lower(p_category))
    OR (
      p_title IS NOT NULL AND p_title <> '' AND (
        lower(l.name) LIKE '%' || lower(p_title) || '%'
        OR lower(p_title) LIKE '%' || lower(l.name) || '%'
      )
    );
$$;

GRANT EXECUTE ON FUNCTION public.preview_nearby_stock(double precision, double precision, text, text, numeric) TO anon, authenticated;

-- 4. Guest-safe read-only stock search RPC for /nearby-stock (omits phone & contact_name)
CREATE OR REPLACE FUNCTION public.search_nearby_stock(
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL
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
  verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    l.id AS listing_id,
    l.name AS listing_name,
    l.category,
    l.specs,
    l.quantity,
    l.price,
    l.mode,
    o.id AS org_id,
    o.name AS org_name,
    o.type AS org_type,
    o.industrial_area,
    o.verified
  FROM public.listings l
  JOIN public.organizations o ON o.id = l.org_id
  WHERE l.quantity > 0
    AND (p_category IS NULL OR p_category = '' OR lower(l.category) = lower(p_category))
    AND (
      p_query IS NULL OR p_query = '' OR
      lower(l.name) LIKE '%' || lower(p_query) || '%' OR
      lower(l.category) LIKE '%' || lower(p_query) || '%' OR
      lower(o.industrial_area) LIKE '%' || lower(p_query) || '%'
    )
  ORDER BY l.updated_at DESC
  LIMIT 60;
$$;

GRANT EXECUTE ON FUNCTION public.search_nearby_stock(text, text) TO anon, authenticated;

-- 5. Contact reveal RPC: returns requester & accepted responder contact_name + phone
--    ONLY when the request is accepted/fulfilled and caller is one of the two parties.
CREATE OR REPLACE FUNCTION public.get_accepted_contacts(p_request_id uuid)
RETURNS TABLE (
  requester_org_name text,
  requester_contact_name text,
  requester_phone text,
  responder_org_name text,
  responder_contact_name text,
  responder_phone text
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
    resp_org.phone AS responder_phone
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

-- 6. Storage bucket 'drafts' allowing anonymous INSERT only (for photos surviving OAuth redirect)
INSERT INTO storage.buckets (id, name, public)
VALUES ('drafts', 'drafts', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "drafts_anon_insert" ON storage.objects;
CREATE POLICY "drafts_anon_insert"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'drafts');

DROP POLICY IF EXISTS "drafts_public_select" ON storage.objects;
CREATE POLICY "drafts_public_select"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'drafts');
