export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type OrganizationType = "factory" | "dealer" | "repair_shop";
export type ListingMode = "sell" | "lend" | "both";
export type ListingSource = "manual" | "response" | "csv";
export type RequestUrgency = "critical" | "today" | "this_week";
export type RequestStatus = "open" | "accepted" | "fulfilled" | "cancelled";
export type MatchReason = "category" | "stock_match";
export type ResponseStatus = "have_it" | "cant_help" | "accepted" | "declined";
export type ResponseMode = "sell" | "lend";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          owner_id: string | null;
          name: string;
          contact_name: string | null;
          type: OrganizationType;
          phone: string | null;
          address: string | null;
          location: unknown;
          industrial_area: string;
          verified: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string | null;
          name: string;
          contact_name?: string | null;
          type: OrganizationType;
          phone?: string | null;
          address?: string | null;
          location: string;
          industrial_area: string;
          verified?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string | null;
          name?: string;
          contact_name?: string | null;
          type?: OrganizationType;
          phone?: string | null;
          address?: string | null;
          location?: string;
          industrial_area?: string;
          verified?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      listings: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          category: string;
          specs: Json;
          quantity: number;
          price: number | null;
          mode: ListingMode;
          photo_url: string | null;
          source: ListingSource;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          category: string;
          specs?: Json;
          quantity?: number;
          price?: number | null;
          mode?: ListingMode;
          photo_url?: string | null;
          source?: ListingSource;
          updated_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          name?: string;
          category?: string;
          specs?: Json;
          quantity?: number;
          price?: number | null;
          mode?: ListingMode;
          photo_url?: string | null;
          source?: ListingSource;
          updated_at?: string;
        };
        Relationships: [];
      };
      requests: {
        Row: {
          id: string;
          requester_org_id: string;
          title: string;
          category: string;
          specs: Json;
          quantity: number;
          urgency: RequestUrgency;
          photo_url: string | null;
          ai_extracted: Json | null;
          status: RequestStatus;
          radius_km: number;
          accepted_response_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          requester_org_id: string;
          title: string;
          category: string;
          specs?: Json;
          quantity?: number;
          urgency?: RequestUrgency;
          photo_url?: string | null;
          ai_extracted?: Json | null;
          status?: RequestStatus;
          radius_km?: number;
          accepted_response_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          requester_org_id?: string;
          title?: string;
          category?: string;
          specs?: Json;
          quantity?: number;
          urgency?: RequestUrgency;
          photo_url?: string | null;
          ai_extracted?: Json | null;
          status?: RequestStatus;
          radius_km?: number;
          accepted_response_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      request_targets: {
        Row: {
          id: string;
          request_id: string;
          org_id: string;
          match_reason: MatchReason;
          seen_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          org_id: string;
          match_reason: MatchReason;
          seen_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          org_id?: string;
          match_reason?: MatchReason;
          seen_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      responses: {
        Row: {
          id: string;
          request_id: string;
          org_id: string;
          status: ResponseStatus;
          price: number | null;
          quantity: number | null;
          mode: ResponseMode | null;
          eta_minutes: number | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          org_id: string;
          status: ResponseStatus;
          price?: number | null;
          quantity?: number | null;
          mode?: ResponseMode | null;
          eta_minutes?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          org_id?: string;
          status?: ResponseStatus;
          price?: number | null;
          quantity?: number | null;
          mode?: ResponseMode | null;
          eta_minutes?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      find_nearby_orgs: {
        Args: { request_id: string };
        Returns: {
          org_id: string;
          org_name: string;
          org_type: string;
          industrial_area: string;
          verified: boolean;
          distance_km: number;
          match_reason: string | null;
          matched_listing_id: string | null;
          matched_listing_name: string | null;
        }[];
      };
      preview_nearby_stock: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_category?: string | null;
          p_title?: string | null;
          p_radius_km?: number;
        };
        Returns: number;
      };
      search_nearby_stock: {
        Args: {
          p_query?: string | null;
          p_category?: string | null;
          p_lat?: number | null;
          p_lng?: number | null;
        };
        Returns: {
          listing_id: string;
          listing_name: string;
          category: string;
          specs: Json;
          quantity: number;
          price: number | null;
          mode: string;
          org_id: string;
          org_name: string;
          org_type: string;
          industrial_area: string;
          verified: boolean;
          distance_km: number | null;
        }[];
      };
      get_accepted_contacts: {
        Args: { p_request_id: string };
        Returns: {
          requester_org_name: string;
          requester_contact_name: string | null;
          requester_phone: string | null;
          responder_org_name: string;
          responder_contact_name: string | null;
          responder_phone: string | null;
          responder_address: string | null;
          responder_industrial_area: string;
          responder_lat: number;
          responder_lng: number;
        }[];
      };
      get_request_responses: {
        Args: { p_request_id: string };
        Returns: {
          id: string;
          request_id: string;
          org_id: string;
          org_name: string;
          industrial_area: string;
          distance_km: number;
          status: ResponseStatus;
          price: number | null;
          quantity: number | null;
          mode: string | null;
          eta_minutes: number | null;
          note: string | null;
          created_at: string;
        }[];
      };
      accept_request_response: {
        Args: { p_request_id: string; p_response_id: string };
        Returns: undefined;
      };
      get_incoming_targets: {
        Args: { p_org_id: string };
        Returns: {
          target_id: string;
          request_id: string;
          match_reason: string;
          seen_at: string | null;
          target_created_at: string;
          title: string;
          category: string;
          specs: Json;
          quantity: number;
          urgency: string;
          photo_url: string | null;
          status: string;
          request_created_at: string;
          requester_area: string;
          distance_km: number;
          my_response_status: string | null;
          my_response_price: number | null;
          my_response_eta: number | null;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
