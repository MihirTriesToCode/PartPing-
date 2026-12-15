-- 0008: Grant schema and table privileges to Supabase API roles.
-- Row Level Security policies (0003 & 0004) enforce row-level access control.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.organizations,
  public.listings,
  public.requests,
  public.request_targets,
  public.responses
TO authenticated, service_role;

GRANT SELECT ON TABLE public.listings TO anon;
