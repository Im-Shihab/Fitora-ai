// Manually derived from supabase/drafts/001_schema.sql. Regenerate from a database once finalized.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          firebase_uid: string;
          full_name: string | null;
          phone: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          firebase_uid: string;
          full_name?: string | null;
          phone?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          firebase_uid?: string;
          full_name?: string | null;
          phone?: string | null;
          created_at?: string;
        };
        Relationships: [        ];
      };
      staff_roles: {
        Row: {
          user_id: string;
          role: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          role: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          role?: string;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "staff_roles_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [        ];
      };
      products: {
        Row: {
          id: string;
          category_id: string;
          sku: string | null;
          brand: string;
          source_url: string | null;
          attributes: Json;
          specs_verified: boolean;
          model_path: string | null;
          name: string;
          slug: string;
          description: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          sku?: string | null;
          brand?: string;
          source_url?: string | null;
          attributes?: Json;
          specs_verified?: boolean;
          model_path?: string | null;
          name: string;
          slug: string;
          description?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          sku?: string | null;
          brand?: string;
          source_url?: string | null;
          attributes?: Json;
          specs_verified?: boolean;
          model_path?: string | null;
          name?: string;
          slug?: string;
          description?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "products_category_id_fkey"; columns: ["category_id"]; isOneToOne: false; referencedRelation: "categories"; referencedColumns: ["id"] },
        ];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          storage_path: string;
          alt_text: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          storage_path: string;
          alt_text?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          storage_path?: string;
          alt_text?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "product_images_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          size: string;
          color: string;
          price_bdt: number;
          stock: number;
          stock_confirmed: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          sku: string;
          size: string;
          color: string;
          price_bdt: number;
          stock?: number;
          stock_confirmed?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          sku?: string;
          size?: string;
          color?: string;
          price_bdt?: number;
          stock?: number;
          stock_confirmed?: boolean;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "product_variants_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          recipient_name: string;
          phone: string;
          address_line: string;
          city: string;
          district: string | null;
          postal_code: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          recipient_name: string;
          phone: string;
          address_line: string;
          city: string;
          district?: string | null;
          postal_code?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          recipient_name?: string;
          phone?: string;
          address_line?: string;
          city?: string;
          district?: string | null;
          postal_code?: string | null;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "addresses_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      wishlist_items: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "wishlist_items_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "wishlist_items_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      cart_items: {
        Row: {
          id: string;
          user_id: string;
          variant_id: string;
          quantity: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          variant_id: string;
          quantity?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          variant_id?: string;
          quantity?: number;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "cart_items_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "cart_items_variant_id_fkey"; columns: ["variant_id"]; isOneToOne: false; referencedRelation: "product_variants"; referencedColumns: ["id"] },
        ];
      };
      delivery_zones: {
        Row: { code: string; label: string; fee_bdt: number };
        Insert: { code: string; label: string; fee_bdt: number };
        Update: { code?: string; label?: string; fee_bdt?: number };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          status: string;
          shipping_address: Json;
          subtotal_bdt: number;
          shipping_bdt: number;
          payment_method: string;
          payment_status: string;
          tracking_carrier: string | null;
          tracking_number: string | null;
          tracking_url: string | null;
          payment_transaction_id: string | null;
          paid_at: string | null;
          client_request_id: string | null;
          total_bdt: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status: string;
          shipping_address: Json;
          subtotal_bdt: number;
          shipping_bdt?: number;
          payment_method?: string;
          payment_status?: string;
          tracking_carrier?: string | null;
          tracking_number?: string | null;
          tracking_url?: string | null;
          payment_transaction_id?: string | null;
          paid_at?: string | null;
          client_request_id?: string | null;
          total_bdt?: never;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: string;
          shipping_address?: Json;
          subtotal_bdt?: number;
          shipping_bdt?: number;
          payment_method?: string;
          payment_status?: string;
          tracking_carrier?: string | null;
          tracking_number?: string | null;
          tracking_url?: string | null;
          payment_transaction_id?: string | null;
          paid_at?: string | null;
          client_request_id?: string | null;
          total_bdt?: never;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "orders_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          variant_id: string | null;
          product_name: string;
          size: string;
          color: string;
          unit_price_bdt: number;
          quantity: number;
          line_total_bdt: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          variant_id?: string | null;
          product_name: string;
          size: string;
          color: string;
          unit_price_bdt: number;
          quantity: number;
          line_total_bdt?: never;
        };
        Update: {
          id?: string;
          order_id?: string;
          variant_id?: string | null;
          product_name?: string;
          size?: string;
          color?: string;
          unit_price_bdt?: number;
          quantity?: number;
          line_total_bdt?: never;
        };
        Relationships: [
          { foreignKeyName: "order_items_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "order_items_variant_id_fkey"; columns: ["variant_id"]; isOneToOne: false; referencedRelation: "product_variants"; referencedColumns: ["id"] },
        ];
      };
      product_reviews: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          rating: number;
          body: string | null;
          is_approved: boolean;
          verified_purchase: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          rating: number;
          body?: string | null;
          is_approved?: boolean;
          verified_purchase?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          rating?: number;
          body?: string | null;
          is_approved?: boolean;
          verified_purchase?: boolean;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "product_reviews_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "product_reviews_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      inventory_movements: {
        Row: {
          id: string;
          variant_id: string;
          product_id: string;
          order_id: string | null;
          actor_id: string | null;
          delta: number;
          previous_stock: number;
          new_stock: number;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          variant_id: string;
          product_id: string;
          order_id?: string | null;
          actor_id?: string | null;
          delta: number;
          previous_stock: number;
          new_stock: number;
          reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          variant_id?: string;
          product_id?: string;
          order_id?: string | null;
          actor_id?: string | null;
          delta?: number;
          previous_stock?: number;
          new_stock?: number;
          reason?: string;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "inventory_movements_variant_id_fkey"; columns: ["variant_id"]; isOneToOne: false; referencedRelation: "product_variants"; referencedColumns: ["id"] },
          { foreignKeyName: "inventory_movements_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
          { foreignKeyName: "inventory_movements_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "inventory_movements_actor_id_fkey"; columns: ["actor_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      product_views: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          viewed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          viewed_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          viewed_at?: string;
        };
        Relationships: [
          { foreignKeyName: "product_views_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "product_views_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      messages: {
        Row: {
          id: string;
          user_id: string;
          sender_id: string | null;
          sender_kind: string;
          body: string;
          product_id: string | null;
          order_id: string | null;
          customer_read_at: string | null;
          staff_read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          sender_id?: string | null;
          sender_kind: string;
          body: string;
          product_id?: string | null;
          order_id?: string | null;
          customer_read_at?: string | null;
          staff_read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          sender_id?: string | null;
          sender_kind?: string;
          body?: string;
          product_id?: string | null;
          order_id?: string | null;
          customer_read_at?: string | null;
          staff_read_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "messages_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "messages_sender_id_fkey"; columns: ["sender_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      fitora_ensure_profile: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      fitora_create_cod_order: {
        Args: { p_shipping_address: Json; p_delivery_zone: string; p_items: Json };
        Returns: string;
      };
      fitora_create_online_order_once: { Args: { p_request_id: string; p_shipping_address: Json; p_delivery_zone: string; p_items: Json }; Returns: string };
      fitora_my_staff_role: { Args: Record<PropertyKey, never>; Returns: string | null };
      fitora_list_staff_profiles: { Args: Record<PropertyKey, never>; Returns: { user_id: string; firebase_uid: string; full_name: string | null; role: string }[] };
      fitora_assign_staff_role: { Args: { p_firebase_uid: string; p_role: string }; Returns: undefined };
      fitora_update_order_tracking: { Args: { p_order_id: string; p_carrier: string; p_number: string; p_url: string | null }; Returns: undefined };
      fitora_mark_messages_read: {
        Args: { p_customer_id: string };
        Returns: number;
      };
      fitora_update_order_status: {
        Args: { p_order_id: string; p_expected_status: string; p_next_status: string };
        Returns: string;
      };
      fitora_create_cod_order_once: {
        Args: { p_request_id: string; p_shipping_address: Json; p_delivery_zone: string; p_items: Json };
        Returns: string;
      };
      fitora_cancel_own_order: { Args: { p_order_id: string }; Returns: string };
      fitora_mark_cod_paid: { Args: { p_order_id: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<Name extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][Name]["Row"];

