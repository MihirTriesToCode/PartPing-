-- ============================================================================
-- 0010_double_blind.sql
-- Double-blind marketplace upgrade (EXPAND + LOCK-DOWN).
-- Does NOT edit or drop existing migrations/RPCs/views (contract happens in 0011).
-- ============================================================================

-- ============================================================================
-- A. NEW OBJECTS & COLUMNS
-- ============================================================================

-- 1. Human-readable opaque buyer request codes: PP-0001, PP-0002, ...
CREATE SEQUENCE IF NOT EXISTS public.request_code_seq START WITH 1;

ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS public_code text;

UPDATE public.requests
SET public_code = 'PP-' || lpad(nextval('public.request_code_seq')::text, 4, '0')
WHERE public_code IS NULL;

ALTER TABLE public.requests
  ALTER COLUMN public_code SET DEFAULT ('PP-' || lpad(nextval('public.request_code_seq')::text, 4, '0'));

ALTER TABLE public.requests
  ALTER COLUMN public_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'requests_public_code_key'
  ) THEN
    ALTER TABLE public.requests
      ADD CONSTRAINT requests_public_code_key UNIQUE (public_code);
  END IF;
END;
$$;

-- 2. Double-blind supplier fields on responses
ALTER TABLE public.responses
  ADD COLUMN IF NOT EXISTS alias_label text,
  ADD COLUMN IF NOT EXISTS verification jsonb,
  ADD COLUMN IF NOT EXISTS verification_photo_path text,
  ADD COLUMN IF NOT EXISTS condition text;

ALTER TABLE public.responses
  DROP CONSTRAINT IF EXISTS responses_condition_check;

ALTER TABLE public.responses
  ADD CONSTRAINT responses_condition_check
  CHECK (condition IS NULL OR condition IN ('new', 'used', 'refurbished'));

-- Assign per-request anonymous supplier label ('Supplier A', 'Supplier B', ...)
CREATE OR REPLACE FUNCTION public.assign_response_alias()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_idx integer;
  v_letter text;
BEGIN
  IF NEW.alias_label IS NOT NULL AND NEW.alias_label <> '' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*)::integer
  INTO v_idx
  FROM public.responses r
  WHERE r.request_id = NEW.request_id;

  IF v_idx < 26 THEN
    v_letter := chr(65 + v_idx);
  ELSE
    v_letter := chr(65 + (v_idx / 26 - 1)) || chr(65 + (v_idx % 26));
  END IF;

  NEW.alias_label := 'Supplier ' || v_letter;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_response_alias() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_responses_assign_alias ON public.responses;
CREATE TRIGGER trg_responses_assign_alias
  BEFORE INSERT ON public.responses
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_response_alias();

-- Backfill alias_label on any existing responses deterministically
WITH numbered AS (
  SELECT
    id,
    row_number() OVER (PARTITION BY request_id ORDER BY created_at, id) - 1 AS idx
  FROM public.responses
  WHERE alias_label IS NULL
)
UPDATE public.responses r
SET alias_label = 'Supplier ' || CASE
  WHEN n.idx < 26 THEN chr(65 + n.idx::integer)
  ELSE chr(65 + ((n.idx / 26)::integer - 1)) || chr(65 + (n.idx % 26)::integer)
END
FROM numbered n
WHERE r.id = n.id;

-- 3. Neutral Pickup Hubs
CREATE TABLE IF NOT EXISTS public.pickup_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  area text NOT NULL,
  address text NOT NULL,
  location geography(Point, 4326) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pickup_points_location_gist_idx
  ON public.pickup_points USING GIST (location);

ALTER TABLE public.pickup_points ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pickup_points_select_authenticated" ON public.pickup_points;
CREATE POLICY "pickup_points_select_authenticated"
  ON public.pickup_points
  FOR SELECT
  TO authenticated
  USING (active = true);

-- 4. Orders (created only via accept_offer RPC; no direct client writes)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.requests(id) ON DELETE CASCADE,
  response_id uuid NOT NULL REFERENCES public.responses(id) ON DELETE CASCADE,
  buyer_org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  pickup_point_id uuid NOT NULL REFERENCES public.pickup_points(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'accepted'
    CHECK (status IN ('accepted', 'paid_held', 'at_hub', 'collected', 'released', 'cancelled')),
  dropoff_code text NOT NULL,
  collect_code text NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'held', 'released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_buyer_org_id_idx ON public.orders (buyer_org_id);
CREATE INDEX IF NOT EXISTS orders_supplier_org_id_idx ON public.orders (supplier_org_id);

CREATE OR REPLACE FUNCTION public.set_orders_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_orders_updated_at();

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 5. Utility helpers (current_org_id, scrub_contact_info, distance_band, round_eta_15)
CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id
  FROM public.organizations o
  WHERE o.owner_id = auth.uid()
  ORDER BY o.created_at ASC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_org_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_org_id() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.scrub_contact_info(p_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_out text;
BEGIN
  IF p_text IS NULL THEN
    RETURN NULL;
  END IF;

  v_out := p_text;
  -- Mask emails
  v_out := regexp_replace(v_out, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[hidden]', 'g');
  -- Mask URLs (http/https/www/common bare domains)
  v_out := regexp_replace(v_out, '(https?://|www\.)\S+', '[hidden]', 'gi');
  -- Mask @handles
  v_out := regexp_replace(v_out, '(^|\s)@[A-Za-z0-9._-]+', '\1[hidden]', 'g');
  -- Mask phone numbers: any run of 7+ digits allowing spaces, dashes, dots, parens, optional +91
  v_out := regexp_replace(v_out, '(\+?91[\s.-]?)?(\d[\s.-]*){7,}', '[hidden]', 'g');

  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public.scrub_contact_info(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.scrub_contact_info(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.scrub_jsonb_values(p_obj jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_obj IS NULL THEN '{}'::jsonb
    WHEN jsonb_typeof(p_obj) <> 'object' THEN p_obj
    ELSE COALESCE(
      (
        SELECT jsonb_object_agg(
          e.key,
          CASE
            WHEN jsonb_typeof(e.value) = 'string'
              THEN to_jsonb(public.scrub_contact_info(e.value #>> '{}'))
            ELSE e.value
          END
        )
        FROM jsonb_each(p_obj) AS e
      ),
      '{}'::jsonb
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.scrub_jsonb_values(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.scrub_jsonb_values(jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.distance_band(p_km double precision)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_km IS NULL THEN '10+ km'
    WHEN p_km < 5.0 THEN '<5 km'
    WHEN p_km <= 10.0 THEN '5-10 km'
    ELSE '10+ km'
  END;
$$;

REVOKE ALL ON FUNCTION public.distance_band(double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.distance_band(double precision) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.round_eta_15(p_minutes integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_minutes IS NULL OR p_minutes <= 0 THEN 15
    ELSE GREATEST(15, (((p_minutes + 14) / 15) * 15))
  END;
$$;

REVOKE ALL ON FUNCTION public.round_eta_15(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.round_eta_15(integer) TO authenticated, service_role;

-- Orders RLS: owner-only SELECT for buyer or supplier org; no direct writes
DROP POLICY IF EXISTS "orders_select_party" ON public.orders;
CREATE POLICY "orders_select_party"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    buyer_org_id = public.current_org_id()
    OR supplier_org_id = public.current_org_id()
  );

-- 6. Sanitised Realtime event stream (NO org ids)
CREATE TABLE IF NOT EXISTS public.request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS request_events_request_id_idx
  ON public.request_events (request_id, created_at DESC);

ALTER TABLE public.request_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "request_events_select_owner" ON public.request_events;
CREATE POLICY "request_events_select_owner"
  ON public.request_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.requests r
      WHERE r.id = request_events.request_id
        AND r.requester_org_id = public.current_org_id()
    )
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.request_id = request_events.request_id
        AND o.supplier_org_id = public.current_org_id()
    )
  );

-- Triggers emitting sanitised request_events
CREATE OR REPLACE FUNCTION public.emit_response_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.request_events (request_id, kind)
  VALUES (
    NEW.request_id,
    CASE WHEN TG_OP = 'INSERT' THEN 'response_created' ELSE 'response_updated' END
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.emit_response_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_responses_emit_event ON public.responses;
CREATE TRIGGER trg_responses_emit_event
  AFTER INSERT OR UPDATE ON public.responses
  FOR EACH ROW
  EXECUTE FUNCTION public.emit_response_event();

CREATE OR REPLACE FUNCTION public.emit_order_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.request_events (request_id, kind)
    VALUES (NEW.request_id, 'order_' || NEW.status);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.emit_order_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_orders_emit_event ON public.orders;
CREATE TRIGGER trg_orders_emit_event
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.emit_order_event();

-- ============================================================================
-- B. INTERNAL MATCHING HELPER + DOUBLE-BLIND RPCs
-- ============================================================================

-- Internal ranking function — nobody can execute directly
CREATE OR REPLACE FUNCTION public._rank_targets(p_request_id uuid)
RETURNS TABLE (
  org_id uuid,
  match_reason text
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
    WHERE r.id = p_request_id
  ),
  tokens AS (
    SELECT DISTINCT tok
    FROM req, regexp_split_to_table(lower(COALESCE(req.title, '')), '[^a-z0-9]+') AS tok
    WHERE length(tok) >= 3
  ),
  ranked AS (
    SELECT
      o.id AS org_id,
      (ST_Distance(o.location, req.origin) / 1000.0) AS distance_km,
      COALESCE(best_match.match_tier, 3) AS match_tier,
      COALESCE(best_match.match_reason, 'category') AS match_reason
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
              req.specs <> '{}'::jsonb
              AND l.specs @> req.specs
            )
            OR EXISTS (
              SELECT 1 FROM tokens t
              WHERE lower(l.name) LIKE '%' || t.tok || '%'
                 OR lower(l.specs::text) LIKE '%' || t.tok || '%'
            )
          ) THEN 1
          WHEN (
            lower(l.category) = lower(req.category)
            OR lower(l.category) LIKE '%' || lower(req.category) || '%'
            OR (lower(req.category) = 'electrical' AND lower(l.category) LIKE '%switchgear%')
          ) THEN 2
          ELSE 3
        END AS match_tier,
        CASE
          WHEN (
            lower(l.name) LIKE '%' || lower(req.title) || '%'
            OR lower(req.title) LIKE '%' || lower(l.name) || '%'
            OR (
              req.specs <> '{}'::jsonb
              AND l.specs @> req.specs
            )
            OR EXISTS (
              SELECT 1 FROM tokens t
              WHERE lower(l.name) LIKE '%' || t.tok || '%'
                 OR lower(l.specs::text) LIKE '%' || t.tok || '%'
            )
          ) THEN 'stock_match'
          ELSE 'category'
        END AS match_reason
      FROM public.listings l
      WHERE l.org_id = o.id
        AND l.quantity > 0
      ORDER BY match_tier ASC, l.updated_at DESC
      LIMIT 1
    ) best_match ON true
    ORDER BY
      COALESCE(best_match.match_tier, 3) ASC,
      (ST_Distance(o.location, req.origin) / 1000.0) ASC
    LIMIT 15
  )
  SELECT r.org_id, r.match_reason
  FROM ranked r;
$$;

REVOKE ALL ON FUNCTION public._rank_targets(uuid) FROM PUBLIC, anon, authenticated;

-- 1. create_request: scrubs inputs, inserts request + targets, returns only a reach band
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
  ON CONFLICT (request_id, org_id) DO NOTHING;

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

REVOKE ALL ON FUNCTION public.create_request(text, text, jsonb, integer, text, text, numeric, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_request(text, text, jsonb, integer, text, text, numeric, jsonb) TO authenticated, service_role;

-- 2. get_my_incoming + mark_target_seen (no requester org, area, exact distance, or photo URL)
CREATE OR REPLACE FUNCTION public.get_my_incoming()
RETURNS TABLE (
  target_id uuid,
  request_id uuid,
  public_code text,
  match_reason text,
  seen_at timestamptz,
  title text,
  category text,
  specs jsonb,
  quantity integer,
  urgency text,
  status text,
  created_at timestamptz,
  distance_band text,
  my_response_status text,
  my_price numeric,
  my_eta_minutes integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rt.id AS target_id,
    r.id AS request_id,
    r.public_code,
    rt.match_reason,
    rt.seen_at,
    public.scrub_contact_info(r.title) AS title,
    r.category,
    public.scrub_jsonb_values(r.specs) AS specs,
    r.quantity,
    r.urgency,
    r.status,
    r.created_at,
    public.distance_band(ST_Distance(my_org.location, req_org.location) / 1000.0) AS distance_band,
    resp.status AS my_response_status,
    resp.price AS my_price,
    resp.eta_minutes AS my_eta_minutes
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
  WHERE rt.org_id = public.current_org_id()
  ORDER BY
    CASE r.urgency
      WHEN 'critical' THEN 0
      WHEN 'today' THEN 1
      ELSE 2
    END ASC,
    r.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_my_incoming() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_incoming() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_target_seen(p_target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  v_org_id := public.current_org_id();
  IF v_org_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.request_targets
  SET seen_at = COALESCE(seen_at, now())
  WHERE id = p_target_id
    AND org_id = v_org_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_target_seen(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_target_seen(uuid) TO authenticated, service_role;

-- 3. respond_to_request (verifies caller is targeted, scrubs note, rounds ETA to 15 min)
CREATE OR REPLACE FUNCTION public.respond_to_request(
  p_request_id uuid,
  p_status text,
  p_price numeric DEFAULT NULL,
  p_quantity integer DEFAULT NULL,
  p_mode text DEFAULT NULL,
  p_condition text DEFAULT NULL,
  p_eta_minutes integer DEFAULT NULL,
  p_note text DEFAULT NULL,
  p_add_to_stock boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_resp_id uuid;
  v_req_title text;
  v_req_category text;
  v_req_specs jsonb;
  v_req_qty integer;
  v_req_status text;
  v_clean_note text;
  v_rounded_eta integer;
  v_existing_listing_id uuid;
BEGIN
  v_org_id := public.current_org_id();
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Organization onboarding required.';
  END IF;

  IF p_status NOT IN ('have_it', 'cant_help') THEN
    RAISE EXCEPTION 'Invalid response status.';
  END IF;

  IF p_condition IS NOT NULL AND p_condition NOT IN ('new', 'used', 'refurbished') THEN
    RAISE EXCEPTION 'Invalid condition.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.request_targets rt
    WHERE rt.request_id = p_request_id
      AND rt.org_id = v_org_id
  ) THEN
    RAISE EXCEPTION 'Not authorized to respond to this request.';
  END IF;

  SELECT r.title, r.category, r.specs, r.quantity, r.status
  INTO v_req_title, v_req_category, v_req_specs, v_req_qty, v_req_status
  FROM public.requests r
  WHERE r.id = p_request_id;

  IF v_req_status IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'Request is no longer open.';
  END IF;

  v_clean_note := NULLIF(btrim(public.scrub_contact_info(COALESCE(p_note, ''))), '');
  v_rounded_eta := CASE
    WHEN p_status = 'have_it' THEN public.round_eta_15(COALESCE(p_eta_minutes, 30))
    ELSE NULL
  END;

  INSERT INTO public.responses (
    request_id,
    org_id,
    status,
    price,
    quantity,
    mode,
    condition,
    eta_minutes,
    note
  )
  VALUES (
    p_request_id,
    v_org_id,
    p_status,
    CASE WHEN p_status = 'have_it' THEN p_price ELSE NULL END,
    CASE WHEN p_status = 'have_it' THEN GREATEST(1, COALESCE(p_quantity, v_req_qty)) ELSE NULL END,
    CASE WHEN p_status = 'have_it' AND p_mode IN ('sell', 'lend') THEN p_mode ELSE NULL END,
    CASE WHEN p_status = 'have_it' THEN p_condition ELSE NULL END,
    v_rounded_eta,
    v_clean_note
  )
  ON CONFLICT (request_id, org_id) DO UPDATE SET
    status = EXCLUDED.status,
    price = EXCLUDED.price,
    quantity = EXCLUDED.quantity,
    mode = EXCLUDED.mode,
    condition = EXCLUDED.condition,
    eta_minutes = EXCLUDED.eta_minutes,
    note = EXCLUDED.note
  RETURNING id INTO v_resp_id;

  IF p_status = 'have_it' AND COALESCE(p_add_to_stock, false) THEN
    SELECT l.id INTO v_existing_listing_id
    FROM public.listings l
    WHERE l.org_id = v_org_id
      AND lower(l.name) = lower(v_req_title)
    LIMIT 1;

    IF v_existing_listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET quantity = GREATEST(1, COALESCE(p_quantity, v_req_qty)),
          price = p_price,
          mode = CASE WHEN p_mode IN ('sell', 'lend') THEN p_mode ELSE 'sell' END,
          source = 'response'
      WHERE id = v_existing_listing_id;
    ELSE
      INSERT INTO public.listings (
        org_id, name, category, specs, quantity, price, mode, source
      )
      VALUES (
        v_org_id,
        v_req_title,
        v_req_category,
        COALESCE(v_req_specs, '{}'::jsonb),
        GREATEST(1, COALESCE(p_quantity, v_req_qty)),
        p_price,
        CASE WHEN p_mode IN ('sell', 'lend') THEN p_mode ELSE 'sell' END,
        'response'
      );
    END IF;
  END IF;

  RETURN v_resp_id;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_request(uuid, text, numeric, integer, text, text, integer, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_request(uuid, text, numeric, integer, text, text, integer, text, boolean) TO authenticated, service_role;

-- 4. get_request_offers (requester only; NO org ids, names, areas, or notes with PII)
CREATE OR REPLACE FUNCTION public.get_request_offers(p_request_id uuid)
RETURNS TABLE (
  offer_id uuid,
  alias_label text,
  distance_band text,
  price numeric,
  quantity integer,
  mode text,
  condition text,
  eta_minutes integer,
  status text,
  note text,
  verification_summary jsonb,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    resp.id AS offer_id,
    COALESCE(resp.alias_label, 'Supplier') AS alias_label,
    public.distance_band(ST_Distance(req_org.location, resp_org.location) / 1000.0) AS distance_band,
    resp.price,
    resp.quantity,
    resp.mode,
    resp.condition,
    public.round_eta_15(resp.eta_minutes) AS eta_minutes,
    resp.status,
    public.scrub_contact_info(resp.note) AS note,
    CASE
      WHEN resp.verification IS NULL THEN NULL
      ELSE jsonb_build_object(
        'match', resp.verification->'match',
        'condition', resp.verification->'condition',
        'confidence', resp.verification->'confidence'
      )
    END AS verification_summary,
    resp.created_at
  FROM public.responses resp
  JOIN public.requests r
    ON r.id = resp.request_id
  JOIN public.organizations req_org
    ON req_org.id = r.requester_org_id
  JOIN public.organizations resp_org
    ON resp_org.id = resp.org_id
  WHERE resp.request_id = p_request_id
    AND r.requester_org_id = public.current_org_id()
  ORDER BY
    CASE resp.status
      WHEN 'accepted' THEN 0
      WHEN 'have_it' THEN 1
      WHEN 'declined' THEN 2
      ELSE 3
    END ASC,
    public.round_eta_15(resp.eta_minutes) ASC NULLS LAST,
    resp.created_at ASC;
$$;

REVOKE ALL ON FUNCTION public.get_request_offers(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_request_offers(uuid) TO authenticated, service_role;

-- 5. accept_offer (requester only; closes request, declines others, creates order + hub)
CREATE OR REPLACE FUNCTION public.accept_offer(
  p_request_id uuid,
  p_offer_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_buyer_org_id uuid;
  v_supplier_org_id uuid;
  v_hub_id uuid;
  v_order_id uuid;
  v_dropoff_code text;
  v_collect_code text;
BEGIN
  v_buyer_org_id := public.current_org_id();
  IF v_buyer_org_id IS NULL THEN
    RAISE EXCEPTION 'Organization onboarding required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.requests r
    WHERE r.id = p_request_id
      AND r.requester_org_id = v_buyer_org_id
      AND r.status = 'open'
  ) THEN
    RAISE EXCEPTION 'Not authorized or request is not open.';
  END IF;

  SELECT resp.org_id
  INTO v_supplier_org_id
  FROM public.responses resp
  WHERE resp.id = p_offer_id
    AND resp.request_id = p_request_id
    AND resp.status = 'have_it';

  IF v_supplier_org_id IS NULL THEN
    RAISE EXCEPTION 'Offer not found or unavailable.';
  END IF;

  -- Pick active pickup hub minimising (distance to buyer + distance to supplier)
  SELECT pp.id
  INTO v_hub_id
  FROM public.pickup_points pp
  JOIN public.organizations b ON b.id = v_buyer_org_id
  JOIN public.organizations s ON s.id = v_supplier_org_id
  WHERE pp.active = true
  ORDER BY (ST_Distance(pp.location, b.location) + ST_Distance(pp.location, s.location)) ASC
  LIMIT 1;

  IF v_hub_id IS NULL THEN
    RAISE EXCEPTION 'No active pickup hub configured.';
  END IF;

  v_dropoff_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
  v_collect_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');

  UPDATE public.requests
  SET status = 'accepted',
      accepted_response_id = p_offer_id
  WHERE id = p_request_id;

  UPDATE public.responses
  SET status = CASE
    WHEN id = p_offer_id THEN 'accepted'
    ELSE 'declined'
  END
  WHERE request_id = p_request_id;

  INSERT INTO public.orders (
    request_id,
    response_id,
    buyer_org_id,
    supplier_org_id,
    pickup_point_id,
    status,
    dropoff_code,
    collect_code,
    payment_status
  )
  VALUES (
    p_request_id,
    p_offer_id,
    v_buyer_org_id,
    v_supplier_org_id,
    v_hub_id,
    'accepted',
    v_dropoff_code,
    v_collect_code,
    'pending'
  )
  RETURNING id INTO v_order_id;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_offer(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_offer(uuid, uuid) TO authenticated, service_role;

-- 6. get_order (role-aware; NO counterpart identity leaked)
CREATE OR REPLACE FUNCTION public.get_order(p_request_id uuid)
RETURNS TABLE (
  order_id uuid,
  request_id uuid,
  public_code text,
  role text,
  status text,
  payment_status text,
  hub_name text,
  hub_area text,
  hub_address text,
  dropoff_code text,
  collect_code text,
  counterpart_label text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id AS order_id,
    o.request_id,
    r.public_code,
    CASE
      WHEN o.buyer_org_id = public.current_org_id() THEN 'buyer'
      ELSE 'supplier'
    END AS role,
    o.status,
    o.payment_status,
    pp.name AS hub_name,
    pp.area AS hub_area,
    pp.address AS hub_address,
    CASE
      WHEN o.supplier_org_id = public.current_org_id() THEN o.dropoff_code
      ELSE NULL
    END AS dropoff_code,
    CASE
      WHEN o.buyer_org_id = public.current_org_id() THEN o.collect_code
      ELSE NULL
    END AS collect_code,
    CASE
      WHEN o.buyer_org_id = public.current_org_id() THEN 'Supplier'
      ELSE 'Buyer ' || r.public_code
    END AS counterpart_label,
    o.created_at,
    o.updated_at
  FROM public.orders o
  JOIN public.requests r ON r.id = o.request_id
  JOIN public.pickup_points pp ON pp.id = o.pickup_point_id
  WHERE o.request_id = p_request_id
    AND (
      o.buyer_org_id = public.current_org_id()
      OR o.supplier_org_id = public.current_org_id()
    );
$$;

REVOKE ALL ON FUNCTION public.get_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_order(uuid) TO authenticated, service_role;

-- 7. demo_pay (buyer only: pending -> held, status -> paid_held)
CREATE OR REPLACE FUNCTION public.demo_pay(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.orders
  SET payment_status = 'held',
      status = 'paid_held'
  WHERE id = p_order_id
    AND buyer_org_id = public.current_org_id()
    AND payment_status = 'pending'
    AND status = 'accepted';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RAISE EXCEPTION 'Order not found, not authorized, or already paid.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.demo_pay(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.demo_pay(uuid) TO authenticated, service_role;

-- 8. get_request_reach (snapped to 0.01 deg grid; returns band only; anon + authenticated)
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
      ST_MakePoint(round(p_lng::numeric, 2)::double precision, round(p_lat::numeric, 2)::double precision),
      4326
    )::geography AS pt
  ),
  tokens AS (
    SELECT DISTINCT tok
    FROM regexp_split_to_table(lower(COALESCE(p_query, '')), '[^a-z0-9]+') AS tok
    WHERE length(tok) >= 3
  ),
  matched AS (
    SELECT COUNT(DISTINCT o.id)::integer AS cnt
    FROM origin
    JOIN public.organizations o
      ON ST_DWithin(
        o.location,
        origin.pt,
        (LEAST(50, GREATEST(1, COALESCE(p_radius, 10))) * 1000.0)::double precision
      )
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
      )
  )
  SELECT CASE
    WHEN cnt = 0 THEN 'none'
    WHEN cnt <= 2 THEN 'few'
    ELSE 'several'
  END
  FROM matched;
$$;

REVOKE ALL ON FUNCTION public.get_request_reach(text, double precision, double precision, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_request_reach(text, double precision, double precision, numeric, text) TO anon, authenticated, service_role;

-- 9. get_market_pulse (category + supplier_band only when 3+ distinct orgs stock it)
CREATE OR REPLACE FUNCTION public.get_market_pulse()
RETURNS TABLE (
  category text,
  supplier_band text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN lower(l.category) LIKE '%bearing%' THEN 'Bearings'
      WHEN lower(l.category) LIKE '%belt%' THEN 'Belts'
      WHEN lower(l.category) LIKE '%valve%' OR lower(l.category) LIKE '%pneumatic%' THEN 'Valves'
      WHEN lower(l.category) LIKE '%sensor%' THEN 'Sensors'
      WHEN lower(l.category) LIKE '%switchgear%' OR lower(l.category) LIKE '%contactor%' OR lower(l.category) LIKE '%electric%' THEN 'Electrical'
      WHEN lower(l.category) LIKE '%motor%' THEN 'Motors'
      WHEN lower(l.category) LIKE '%fastener%' THEN 'Fasteners'
      ELSE 'Other'
    END AS category,
    CASE
      WHEN COUNT(DISTINCT l.org_id) >= 6 THEN 'many'
      WHEN COUNT(DISTINCT l.org_id) >= 4 THEN 'several'
      ELSE 'few'
    END AS supplier_band
  FROM public.listings l
  WHERE l.quantity > 0
  GROUP BY 1
  HAVING COUNT(DISTINCT l.org_id) >= 3
  ORDER BY 1 ASC;
$$;

REVOKE ALL ON FUNCTION public.get_market_pulse() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_market_pulse() TO anon, authenticated, service_role;

-- 10. can_view_request_photo (returns storage path only to requester or target)
CREATE OR REPLACE FUNCTION public.can_view_request_photo(p_request_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.photo_url
  FROM public.requests r
  WHERE r.id = p_request_id
    AND (
      r.requester_org_id = public.current_org_id()
      OR EXISTS (
        SELECT 1
        FROM public.request_targets rt
        WHERE rt.request_id = r.id
          AND rt.org_id = public.current_org_id()
      )
    )
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.can_view_request_photo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_request_photo(uuid) TO authenticated, service_role;

-- 11. attach_verification (service_role only)
CREATE OR REPLACE FUNCTION public.attach_verification(
  p_response_id uuid,
  p_path text,
  p_result jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.responses
  SET verification_photo_path = p_path,
      verification = p_result
  WHERE id = p_response_id;
END;
$$;

REVOKE ALL ON FUNCTION public.attach_verification(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attach_verification(uuid, text, jsonb) TO service_role;

-- 12. hub_advance_order (service_role only)
CREATE OR REPLACE FUNCTION public.hub_advance_order(
  p_code text,
  p_kind text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
BEGIN
  IF p_kind = 'dropoff' THEN
    UPDATE public.orders
    SET status = 'at_hub'
    WHERE dropoff_code = p_code
      AND status IN ('accepted', 'paid_held')
    RETURNING id INTO v_order_id;
  ELSIF p_kind = 'collect' THEN
    UPDATE public.orders
    SET status = 'collected',
        payment_status = 'released'
    WHERE collect_code = p_code
      AND status = 'at_hub'
    RETURNING id INTO v_order_id;

    IF v_order_id IS NOT NULL THEN
      UPDATE public.requests
      SET status = 'fulfilled'
      WHERE id = (SELECT request_id FROM public.orders WHERE id = v_order_id);
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid kind: expected dropoff or collect.';
  END IF;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'No matching order found for code and transition.';
  END IF;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.hub_advance_order(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_advance_order(text, text) TO service_role;

-- ============================================================================
-- C. LOCK-DOWN
-- ============================================================================

-- 1. Drop leaky SELECT policies and replace with strict owner-only policies
DROP POLICY IF EXISTS "organizations_select_authenticated" ON public.organizations;
DROP POLICY IF EXISTS "organizations_select_owner" ON public.organizations;
CREATE POLICY "organizations_select_owner"
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "listings_select_public" ON public.listings;
DROP POLICY IF EXISTS "listings_select_authenticated" ON public.listings;
DROP POLICY IF EXISTS "listings_select_owner" ON public.listings;
CREATE POLICY "listings_select_owner"
  ON public.listings
  FOR SELECT
  TO authenticated
  USING (org_id = public.current_org_id());

DROP POLICY IF EXISTS "requests_select_requester_or_target" ON public.requests;
DROP POLICY IF EXISTS "requests_select_requester" ON public.requests;
CREATE POLICY "requests_select_requester"
  ON public.requests
  FOR SELECT
  TO authenticated
  USING (requester_org_id = public.current_org_id());

DROP POLICY IF EXISTS "request_targets_select_requester_or_target" ON public.request_targets;
DROP POLICY IF EXISTS "request_targets_select_target" ON public.request_targets;
CREATE POLICY "request_targets_select_target"
  ON public.request_targets
  FOR SELECT
  TO authenticated
  USING (org_id = public.current_org_id());

DROP POLICY IF EXISTS "responses_select_requester_or_responder" ON public.responses;
DROP POLICY IF EXISTS "responses_select_responder" ON public.responses;
CREATE POLICY "responses_select_responder"
  ON public.responses
  FOR SELECT
  TO authenticated
  USING (org_id = public.current_org_id());

-- Drop old client write policies on requests/request_targets/responses
DROP POLICY IF EXISTS "requests_insert_requester" ON public.requests;
DROP POLICY IF EXISTS "requests_update_requester" ON public.requests;
DROP POLICY IF EXISTS "requests_delete_requester" ON public.requests;
DROP POLICY IF EXISTS "request_targets_insert_requester" ON public.request_targets;
DROP POLICY IF EXISTS "request_targets_update_target_seen" ON public.request_targets;
DROP POLICY IF EXISTS "request_targets_delete_requester" ON public.request_targets;
DROP POLICY IF EXISTS "responses_insert_targeted_org" ON public.responses;
DROP POLICY IF EXISTS "responses_update_responder" ON public.responses;
DROP POLICY IF EXISTS "responses_delete_responder" ON public.responses;

-- 2. Revoke direct table privileges (overriding 0008_grant_table_privileges.sql)
REVOKE SELECT ON TABLE public.listings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.requests,
  public.request_targets,
  public.responses,
  public.orders,
  public.request_events,
  public.pickup_points
FROM anon, authenticated;

GRANT SELECT ON TABLE public.pickup_points, public.orders, public.request_events TO authenticated;
GRANT ALL ON TABLE public.pickup_points, public.orders, public.request_events TO service_role;

-- 3. Revoke public_listings_view (do not drop yet)
REVOKE ALL ON TABLE public.public_listings_view FROM PUBLIC, anon, authenticated;

-- 4. Revoke old leaky RPCs (do not drop yet for rollback safety)
REVOKE ALL ON FUNCTION public.find_nearby_orgs(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_incoming_targets(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_request_responses(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_accepted_contacts(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.search_nearby_stock(text, text, double precision, double precision) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.preview_nearby_stock(double precision, double precision, text, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_org_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_request_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_request_target(uuid) FROM PUBLIC, anon;

-- 5. Realtime publication: add request_events; keep request_targets (own-org only)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'request_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.request_events;
  END IF;
END;
$$;

-- 6. Private Storage buckets
UPDATE storage.buckets SET public = false WHERE id = 'drafts';
DROP POLICY IF EXISTS "drafts_public_select" ON storage.objects;

INSERT INTO storage.buckets (id, name, public)
VALUES ('part-photos', 'part-photos', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "part_photos_public_select" ON storage.objects;

-- 7. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
