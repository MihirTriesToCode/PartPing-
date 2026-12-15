-- Enable PostGIS and UUID generation
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organizations (factories, spare-parts dealers, repair shops)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('factory', 'dealer', 'repair_shop')),
  phone text,
  address text,
  location geography(Point, 4326) NOT NULL,
  industrial_area text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS organizations_location_gist_idx
  ON public.organizations USING GIST (location);

CREATE INDEX IF NOT EXISTS organizations_owner_id_idx
  ON public.organizations (owner_id);

CREATE INDEX IF NOT EXISTS organizations_industrial_area_idx
  ON public.organizations (industrial_area);

-- 2. Listings (current spare-parts inventory per organization)
CREATE TABLE IF NOT EXISTS public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  price numeric(12, 2),
  mode text NOT NULL DEFAULT 'sell' CHECK (mode IN ('sell', 'lend', 'both')),
  photo_url text,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'response', 'csv')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS listings_org_id_idx
  ON public.listings (org_id);

CREATE INDEX IF NOT EXISTS listings_category_idx
  ON public.listings (lower(category));

CREATE INDEX IF NOT EXISTS listings_specs_gin_idx
  ON public.listings USING GIN (specs);

CREATE OR REPLACE FUNCTION public.set_listings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_listings_updated_at();

-- 3. Requests (urgent spare-part pings from factories/shops)
CREATE TABLE IF NOT EXISTS public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  urgency text NOT NULL DEFAULT 'today' CHECK (urgency IN ('critical', 'today', 'this_week')),
  photo_url text,
  ai_extracted jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'fulfilled', 'cancelled')),
  radius_km numeric(6, 2) NOT NULL DEFAULT 10 CHECK (radius_km > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS requests_requester_org_id_idx
  ON public.requests (requester_org_id);

CREATE INDEX IF NOT EXISTS requests_status_idx
  ON public.requests (status);

-- 4. Request Targets (matched nearby organizations notified for a request)
CREATE TABLE IF NOT EXISTS public.request_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  match_reason text NOT NULL CHECK (match_reason IN ('category', 'stock_match')),
  seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, org_id)
);

CREATE INDEX IF NOT EXISTS request_targets_request_id_idx
  ON public.request_targets (request_id);

CREATE INDEX IF NOT EXISTS request_targets_org_id_idx
  ON public.request_targets (org_id);

-- 5. Responses (quotes / stock confirmations from targeted organizations)
CREATE TABLE IF NOT EXISTS public.responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('have_it', 'cant_help')),
  price numeric(12, 2),
  quantity integer CHECK (quantity IS NULL OR quantity >= 0),
  mode text CHECK (mode IN ('sell', 'lend')),
  eta_minutes integer CHECK (eta_minutes IS NULL OR eta_minutes >= 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, org_id)
);

CREATE INDEX IF NOT EXISTS responses_request_id_idx
  ON public.responses (request_id);

CREATE INDEX IF NOT EXISTS responses_org_id_idx
  ON public.responses (org_id);
