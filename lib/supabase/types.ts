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
export type PartCondition = "new" | "used" | "refurbished";
export type OrderStatus =
  | "accepted"
  | "paid_held"
  | "at_hub"
  | "collected"
  | "released"
  | "cancelled";
export type PaymentStatus = "pending" | "held" | "released";
export type ReachBand = "none" | "few" | "several";
export type SupplierBand = "few" | "several" | "many";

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
          public_code: string;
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
          public_code?: string;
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
          public_code?: string;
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
          alias_label: string | null;
          verification: Json | null;
          verification_photo_path: string | null;
          condition: PartCondition | null;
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
          alias_label?: string | null;
          verification?: Json | null;
          verification_photo_path?: string | null;
          condition?: PartCondition | null;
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
          alias_label?: string | null;
          verification?: Json | null;
          verification_photo_path?: string | null;
          condition?: PartCondition | null;
          created_at?: string;
        };
        Relationships: [];
      };
      pickup_points: {
        Row: {
          id: string;
          name: string;
          area: string;
          address: string;
          location: unknown;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          area: string;
          address: string;
          location: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          area?: string;
          address?: string;
          location?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          request_id: string;
          response_id: string;
          buyer_org_id: string;
          supplier_org_id: string;
          pickup_point_id: string;
          status: OrderStatus;
          dropoff_code: string;
          collect_code: string;
          payment_status: PaymentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          response_id: string;
          buyer_org_id: string;
          supplier_org_id: string;
          pickup_point_id: string;
          status?: OrderStatus;
          dropoff_code: string;
          collect_code: string;
          payment_status?: PaymentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          response_id?: string;
          buyer_org_id?: string;
          supplier_org_id?: string;
          pickup_point_id?: string;
          status?: OrderStatus;
          dropoff_code?: string;
          collect_code?: string;
          payment_status?: PaymentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      request_events: {
        Row: {
          id: string;
          request_id: string;
          kind: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          kind: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          kind?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      current_org_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      scrub_contact_info: {
        Args: { p_text: string };
        Returns: string;
      };
      create_request: {
        Args: {
          p_title: string;
          p_category: string;
          p_specs?: Json;
          p_quantity?: number;
          p_urgency?: string;
          p_photo_path?: string | null;
          p_radius_km?: number;
          p_ai_extracted?: Json | null;
        };
        Returns: {
          request_id: string;
          public_code: string;
          reach_band: ReachBand;
        }[];
      };
      get_my_incoming: {
        Args: Record<PropertyKey, never>;
        Returns: {
          target_id: string;
          request_id: string;
          public_code: string;
          match_reason: string;
          seen_at: string | null;
          title: string;
          category: string;
          specs: Json;
          quantity: number;
          urgency: string;
          status: string;
          created_at: string;
          distance_band: string;
          my_response_status: string | null;
          my_price: number | null;
          my_eta_minutes: number | null;
        }[];
      };
      mark_target_seen: {
        Args: { p_target_id: string };
        Returns: undefined;
      };
      respond_to_request: {
        Args: {
          p_request_id: string;
          p_status: string;
          p_price?: number | null;
          p_quantity?: number | null;
          p_mode?: string | null;
          p_condition?: string | null;
          p_eta_minutes?: number | null;
          p_note?: string | null;
          p_add_to_stock?: boolean;
        };
        Returns: string;
      };
      get_request_offers: {
        Args: { p_request_id: string };
        Returns: {
          offer_id: string;
          alias_label: string;
          distance_band: string;
          price: number | null;
          quantity: number | null;
          mode: string | null;
          condition: string | null;
          eta_minutes: number | null;
          status: ResponseStatus;
          note: string | null;
          verification_summary: Json | null;
          created_at: string;
        }[];
      };
      accept_offer: {
        Args: { p_request_id: string; p_offer_id: string };
        Returns: string;
      };
      get_order: {
        Args: { p_request_id: string };
        Returns: {
          order_id: string;
          request_id: string;
          public_code: string;
          role: "buyer" | "supplier";
          status: OrderStatus;
          payment_status: PaymentStatus;
          hub_name: string;
          hub_area: string;
          hub_address: string;
          dropoff_code: string | null;
          collect_code: string | null;
          counterpart_label: string;
          created_at: string;
          updated_at: string;
        }[];
      };
      demo_pay: {
        Args: { p_order_id: string };
        Returns: undefined;
      };
      get_request_reach: {
        Args: {
          p_category: string;
          p_lat: number;
          p_lng: number;
          p_radius?: number;
          p_query?: string | null;
        };
        Returns: ReachBand;
      };
      get_market_pulse: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category: string;
          supplier_band: SupplierBand;
        }[];
      };
      can_view_request_photo: {
        Args: { p_request_id: string };
        Returns: string | null;
      };
      attach_verification: {
        Args: { p_response_id: string; p_path: string; p_result: Json };
        Returns: undefined;
      };
      hub_advance_order: {
        Args: { p_code: string; p_kind: "dropoff" | "collect" };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
