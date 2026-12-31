// Manually derived from supabase/drafts/001_schema.sql. Regenerate from a database once finalized.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          firebase_uid: string;
          email: string | null;
          full_name: string | null;
          phone: string | null;
          account_status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          firebase_uid: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          account_status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          firebase_uid?: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          account_status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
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
          parent_id: string | null;
          description: string;
          image_path: string | null;
          sort_order: number;
          seo_title: string | null;
          seo_description: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          parent_id?: string | null;
          description?: string;
          image_path?: string | null;
          sort_order?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          parent_id?: string | null;
          description?: string;
          image_path?: string | null;
          sort_order?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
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
          status: string;
          is_featured: boolean;
          compare_at_price_bdt: number | null;
          seo_title: string | null;
          seo_description: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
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
          status?: string;
          is_featured?: boolean;
          compare_at_price_bdt?: number | null;
          seo_title?: string | null;
          seo_description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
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
          status?: string;
          is_featured?: boolean;
          compare_at_price_bdt?: number | null;
          seo_title?: string | null;
          seo_description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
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
          discount_bdt: number;
          coupon_code: string | null;
          admin_notes: string | null;
          payment_method: string;
          payment_status: string;
          tracking_carrier: string | null;
          tracking_number: string | null;
          tracking_url: string | null;
          payment_transaction_id: string | null;
          paid_at: string | null;
          client_request_id: string | null;
          total_bdt: number;
          final_total_bdt: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status: string;
          shipping_address: Json;
          subtotal_bdt: number;
          shipping_bdt?: number;
          discount_bdt?: number;
          coupon_code?: string | null;
          admin_notes?: string | null;
          payment_method?: string;
          payment_status?: string;
          tracking_carrier?: string | null;
          tracking_number?: string | null;
          tracking_url?: string | null;
          payment_transaction_id?: string | null;
          paid_at?: string | null;
          client_request_id?: string | null;
          total_bdt?: never;
          final_total_bdt?: never;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: string;
          shipping_address?: Json;
          subtotal_bdt?: number;
          shipping_bdt?: number;
          discount_bdt?: number;
          coupon_code?: string | null;
          admin_notes?: string | null;
          payment_method?: string;
          payment_status?: string;
          tracking_carrier?: string | null;
          tracking_number?: string | null;
          tracking_url?: string | null;
          payment_transaction_id?: string | null;
          paid_at?: string | null;
          client_request_id?: string | null;
          total_bdt?: never;
          final_total_bdt?: never;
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
      collections: {
        Row: { id: string; name: string; slug: string; description: string; collection_type: string; image_path: string | null; sort_order: number; is_active: boolean; seo_title: string | null; seo_description: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; name: string; slug: string; description?: string; collection_type?: string; image_path?: string | null; sort_order?: number; is_active?: boolean; seo_title?: string | null; seo_description?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; name?: string; slug?: string; description?: string; collection_type?: string; image_path?: string | null; sort_order?: number; is_active?: boolean; seo_title?: string | null; seo_description?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      collection_products: {
        Row: { collection_id: string; product_id: string; sort_order: number };
        Insert: { collection_id: string; product_id: string; sort_order?: number };
        Update: { collection_id?: string; product_id?: string; sort_order?: number };
        Relationships: [
          { foreignKeyName: "collection_products_collection_id_fkey"; columns: ["collection_id"]; isOneToOne: false; referencedRelation: "collections"; referencedColumns: ["id"] },
          { foreignKeyName: "collection_products_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      order_status_history: {
        Row: { id: string; order_id: string; from_status: string | null; to_status: string; changed_by: string | null; note: string | null; created_at: string };
        Insert: { id?: string; order_id: string; from_status?: string | null; to_status: string; changed_by?: string | null; note?: string | null; created_at?: string };
        Update: { id?: string; order_id?: string; from_status?: string | null; to_status?: string; changed_by?: string | null; note?: string | null; created_at?: string };
        Relationships: [
          { foreignKeyName: "order_status_history_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
        ];
      };
      coupons: {
        Row: { id: string; code: string; description: string; discount_type: string; discount_value: number; min_purchase_bdt: number; max_discount_bdt: number | null; starts_at: string | null; expires_at: string | null; usage_limit: number | null; per_customer_limit: number | null; usage_count: number; is_active: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; code: string; description?: string; discount_type: string; discount_value: number; min_purchase_bdt?: number; max_discount_bdt?: number | null; starts_at?: string | null; expires_at?: string | null; usage_limit?: number | null; per_customer_limit?: number | null; usage_count?: number; is_active?: boolean; created_at?: string; updated_at?: string };
        Update: { id?: string; code?: string; description?: string; discount_type?: string; discount_value?: number; min_purchase_bdt?: number; max_discount_bdt?: number | null; starts_at?: string | null; expires_at?: string | null; usage_limit?: number | null; per_customer_limit?: number | null; usage_count?: number; is_active?: boolean; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      coupon_redemptions: {
        Row: { id: string; coupon_id: string; order_id: string; user_id: string; discount_bdt: number; created_at: string };
        Insert: { id?: string; coupon_id: string; order_id: string; user_id: string; discount_bdt: number; created_at?: string };
        Update: { id?: string; coupon_id?: string; order_id?: string; user_id?: string; discount_bdt?: number; created_at?: string };
        Relationships: [
          { foreignKeyName: "coupon_redemptions_coupon_id_fkey"; columns: ["coupon_id"]; isOneToOne: false; referencedRelation: "coupons"; referencedColumns: ["id"] },
          { foreignKeyName: "coupon_redemptions_order_id_fkey"; columns: ["order_id"]; isOneToOne: true; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "coupon_redemptions_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      homepage_sections: {
        Row: { id: string; section_key: string; section_type: string; title: string; subtitle: string; body: string; image_path: string | null; cta_label: string | null; cta_url: string | null; config: Json; sort_order: number; is_visible: boolean; updated_at: string };
        Insert: { id?: string; section_key: string; section_type: string; title?: string; subtitle?: string; body?: string; image_path?: string | null; cta_label?: string | null; cta_url?: string | null; config?: Json; sort_order?: number; is_visible?: boolean; updated_at?: string };
        Update: { id?: string; section_key?: string; section_type?: string; title?: string; subtitle?: string; body?: string; image_path?: string | null; cta_label?: string | null; cta_url?: string | null; config?: Json; sort_order?: number; is_visible?: boolean; updated_at?: string };
        Relationships: [];
      };
      cms_pages: {
        Row: { id: string; slug: string; title: string; content: string; page_type: string; is_published: boolean; seo_title: string | null; seo_description: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; slug: string; title: string; content?: string; page_type?: string; is_published?: boolean; seo_title?: string | null; seo_description?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; slug?: string; title?: string; content?: string; page_type?: string; is_published?: boolean; seo_title?: string | null; seo_description?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      navigation_items: {
        Row: { id: string; location: string; label: string; href: string; sort_order: number; is_visible: boolean; open_in_new_tab: boolean; updated_at: string };
        Insert: { id?: string; location: string; label: string; href: string; sort_order?: number; is_visible?: boolean; open_in_new_tab?: boolean; updated_at?: string };
        Update: { id?: string; location?: string; label?: string; href?: string; sort_order?: number; is_visible?: boolean; open_in_new_tab?: boolean; updated_at?: string };
        Relationships: [];
      };
      store_settings: {
        Row: { key: string; value: Json; is_public: boolean; updated_at: string };
        Insert: { key: string; value?: Json; is_public?: boolean; updated_at?: string };
        Update: { key?: string; value?: Json; is_public?: boolean; updated_at?: string };
        Relationships: [];
      };
      media_assets: {
        Row: { id: string; bucket: string; storage_path: string; file_name: string; mime_type: string; size_bytes: number; alt_text: string; uploaded_by: string | null; created_at: string };
        Insert: { id?: string; bucket?: string; storage_path: string; file_name: string; mime_type: string; size_bytes: number; alt_text?: string; uploaded_by?: string | null; created_at?: string };
        Update: { id?: string; bucket?: string; storage_path?: string; file_name?: string; mime_type?: string; size_bytes?: number; alt_text?: string; uploaded_by?: string | null; created_at?: string };
        Relationships: [];
      };
      staff_activity_logs: {
        Row: { id: string; actor_id: string | null; actor_role: string | null; action: string; entity_type: string; entity_id: string | null; details: Json; created_at: string };
        Insert: { id?: string; actor_id?: string | null; actor_role?: string | null; action: string; entity_type: string; entity_id?: string | null; details?: Json; created_at?: string };
        Update: { id?: string; actor_id?: string | null; actor_role?: string | null; action?: string; entity_type?: string; entity_id?: string | null; details?: Json; created_at?: string };
        Relationships: [];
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
      fitora_update_order_notes: { Args: { p_order_id: string; p_notes: string }; Returns: undefined };
      fitora_validate_coupon: { Args: { p_code: string; p_subtotal_bdt: number }; Returns: { valid: boolean; code: string; discount_bdt: number; message: string }[] };
      fitora_create_cod_order_with_coupon: { Args: { p_request_id: string; p_shipping_address: Json; p_delivery_zone: string; p_items: Json; p_coupon_code?: string | null }; Returns: string };
      fitora_log_staff_action: { Args: { p_action: string; p_entity_type: string; p_entity_id?: string | null; p_details?: Json }; Returns: undefined };
      fitora_list_customers: { Args: Record<PropertyKey, never>; Returns: { id: string; firebase_uid: string; full_name: string | null; phone: string | null; account_status: string; staff_role: string | null; order_count: number; total_spent_bdt: number; last_order_at: string | null; created_at: string }[] };
      fitora_set_customer_status: { Args: { p_profile_id: string; p_status: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<Name extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][Name]["Row"];

