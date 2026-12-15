/**
 * Placeholder Database types for Supabase.
 * Replace with generated types once schema & PostGIS migrations are applied:
 *   npx supabase gen types typescript --project-id <id> > lib/supabase/types.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
