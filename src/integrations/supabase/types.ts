export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      order_blanks: {
        Row: {
          blank_number: number
          client_material: string | null
          created_at: string
          has_basis_model: string | null
          id: string
          lines: Json
          manager: string | null
          nds: number
          notes: string | null
          order_id: string
          order_title: string | null
          planned_date: string | null
          total: number
        }
        Insert: {
          blank_number: number
          client_material?: string | null
          created_at?: string
          has_basis_model?: string | null
          id?: string
          lines?: Json
          manager?: string | null
          nds?: number
          notes?: string | null
          order_id: string
          order_title?: string | null
          planned_date?: string | null
          total?: number
        }
        Update: {
          blank_number?: number
          client_material?: string | null
          created_at?: string
          has_basis_model?: string | null
          id?: string
          lines?: Json
          manager?: string | null
          nds?: number
          notes?: string | null
          order_id?: string
          order_title?: string | null
          planned_date?: string | null
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_blanks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          order_id: string
          stage: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          order_id: string
          stage: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          order_id?: string
          stage?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_comments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_files: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_type: string | null
          id: string
          order_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_type?: string | null
          id?: string
          order_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_type?: string | null
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          checklist_items: Json
          client_email: string | null
          client_name: string
          client_phone: string
          constructor_accepted_at: string | null
          created_at: string
          description: string | null
          id: string
          order_number: number
          order_type: string
          specifications: Json | null
          status: string
          supply_accepted_at: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          checklist_items?: Json
          client_email?: string | null
          client_name: string
          client_phone: string
          constructor_accepted_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          order_number?: number
          order_type: string
          specifications?: Json | null
          status?: string
          supply_accepted_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          checklist_items?: Json
          client_email?: string | null
          client_name?: string
          client_phone?: string
          constructor_accepted_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          order_number?: number
          order_type?: string
          specifications?: Json | null
          status?: string
          supply_accepted_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          company_name: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          position: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      supplier_price_files: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_type: string | null
          id: string
          supplier_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_type?: string | null
          id?: string
          supplier_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_type?: string | null
          id?: string
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_price_files_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_prices: {
        Row: {
          created_at: string
          currency: string
          id: string
          material_name: string
          price: number
          supplier_id: string
          unit: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          material_name: string
          price?: number
          supplier_id: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          material_name?: string
          price?: number
          supplier_id?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_prices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          category: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          category?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          category?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      supply_deliveries: {
        Row: {
          actual_date: string | null
          created_at: string
          expected_date: string | null
          id: string
          material_name: string
          notes: string | null
          order_id: string | null
          qty: number
          status: string
          supplier_id: string | null
          unit: string
          updated_at: string
        }
        Insert: {
          actual_date?: string | null
          created_at?: string
          expected_date?: string | null
          id?: string
          material_name: string
          notes?: string | null
          order_id?: string | null
          qty?: number
          status?: string
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          actual_date?: string | null
          created_at?: string
          expected_date?: string | null
          id?: string
          material_name?: string
          notes?: string | null
          order_id?: string | null
          qty?: number
          status?: string
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supply_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_deliveries_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supply_materials: {
        Row: {
          created_at: string
          id: string
          material_name: string
          order_id: string
          price: number | null
          qty_received: number
          qty_required: number
          status: string
          supplier: string | null
          supplier_id: string | null
          unit: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          material_name: string
          order_id: string
          price?: number | null
          qty_received?: number
          qty_required?: number
          status?: string
          supplier?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_name?: string
          order_id?: string
          price?: number | null
          qty_received?: number
          qty_required?: number
          status?: string
          supplier?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supply_materials_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      warehouse_inventory_checks: {
        Row: {
          actual_qty: number
          checked_by: string
          created_at: string
          difference: number
          expected_qty: number
          id: string
          item_id: string
          notes: string | null
        }
        Insert: {
          actual_qty?: number
          checked_by: string
          created_at?: string
          difference?: number
          expected_qty?: number
          id?: string
          item_id: string
          notes?: string | null
        }
        Update: {
          actual_qty?: number
          checked_by?: string
          created_at?: string
          difference?: number
          expected_qty?: number
          id?: string
          item_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_inventory_checks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "warehouse_items"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_items: {
        Row: {
          barcode: string | null
          category: string
          cell: string | null
          created_at: string
          id: string
          last_inventory_at: string | null
          location: string | null
          min_qty: number
          name: string
          notes: string | null
          order_id: string | null
          qty_on_hand: number
          row_num: string | null
          shelf: string | null
          supplier_id: string | null
          unit: string
          updated_at: string
          zone: string | null
        }
        Insert: {
          barcode?: string | null
          category?: string
          cell?: string | null
          created_at?: string
          id?: string
          last_inventory_at?: string | null
          location?: string | null
          min_qty?: number
          name: string
          notes?: string | null
          order_id?: string | null
          qty_on_hand?: number
          row_num?: string | null
          shelf?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
          zone?: string | null
        }
        Update: {
          barcode?: string | null
          category?: string
          cell?: string | null
          created_at?: string
          id?: string
          last_inventory_at?: string | null
          location?: string | null
          min_qty?: number
          name?: string
          notes?: string | null
          order_id?: string | null
          qty_on_hand?: number
          row_num?: string | null
          shelf?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_movements: {
        Row: {
          created_at: string
          created_by: string
          document_number: string | null
          id: string
          item_id: string
          movement_source: string | null
          movement_type: string
          note: string | null
          order_id: string | null
          qty: number
        }
        Insert: {
          created_at?: string
          created_by: string
          document_number?: string | null
          id?: string
          item_id: string
          movement_source?: string | null
          movement_type: string
          note?: string | null
          order_id?: string | null
          qty: number
        }
        Update: {
          created_at?: string
          created_by?: string
          document_number?: string | null
          id?: string
          item_id?: string
          movement_source?: string | null
          movement_type?: string
          note?: string | null
          order_id?: string | null
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "warehouse_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      link_orders_by_email: {
        Args: { _email: string; _user_id: string }
        Returns: number
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "manager"
        | "constructor"
        | "supply"
        | "production"
        | "warehouse"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "manager",
        "constructor",
        "supply",
        "production",
        "warehouse",
      ],
    },
  },
} as const
