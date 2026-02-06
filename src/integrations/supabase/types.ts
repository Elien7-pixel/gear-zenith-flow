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
      booking_items: {
        Row: {
          booking_id: string
          created_at: string
          duration: Database["public"]["Enums"]["duration_type"]
          gear_id: string
          id: string
          price: number
        }
        Insert: {
          booking_id: string
          created_at?: string
          duration: Database["public"]["Enums"]["duration_type"]
          gear_id: string
          id?: string
          price: number
        }
        Update: {
          booking_id?: string
          created_at?: string
          duration?: Database["public"]["Enums"]["duration_type"]
          gear_id?: string
          id?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_items_gear_id_fkey"
            columns: ["gear_id"]
            isOneToOne: false
            referencedRelation: "analytics_gear_usage"
            referencedColumns: ["gear_id"]
          },
          {
            foreignKeyName: "booking_items_gear_id_fkey"
            columns: ["gear_id"]
            isOneToOne: false
            referencedRelation: "gear"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          account_manager_id: string
          approved_at: string | null
          approved_by: string | null
          client: string
          created_at: string
          creator_id: string
          decline_reason: Database["public"]["Enums"]["decline_reason"] | null
          id: string
          invoice_email_error: string | null
          invoice_email_sent_at: string | null
          invoiced: boolean
          invoiced_at: string | null
          invoiced_by: string | null
          shoot_date: string | null
          shoot_duration: Database["public"]["Enums"]["duration_type"]
          shoot_name: string
          status: Database["public"]["Enums"]["booking_status"]
          total_ex_vat: number | null
          total_inc_vat: number | null
          track_number: string
          updated_at: string
          vat_amount: number | null
          xero_invoice_id: string | null
        }
        Insert: {
          account_manager_id: string
          approved_at?: string | null
          approved_by?: string | null
          client: string
          created_at?: string
          creator_id: string
          decline_reason?: Database["public"]["Enums"]["decline_reason"] | null
          id?: string
          invoice_email_error?: string | null
          invoice_email_sent_at?: string | null
          invoiced?: boolean
          invoiced_at?: string | null
          invoiced_by?: string | null
          shoot_date?: string | null
          shoot_duration: Database["public"]["Enums"]["duration_type"]
          shoot_name: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_ex_vat?: number | null
          total_inc_vat?: number | null
          track_number: string
          updated_at?: string
          vat_amount?: number | null
          xero_invoice_id?: string | null
        }
        Update: {
          account_manager_id?: string
          approved_at?: string | null
          approved_by?: string | null
          client?: string
          created_at?: string
          creator_id?: string
          decline_reason?: Database["public"]["Enums"]["decline_reason"] | null
          id?: string
          invoice_email_error?: string | null
          invoice_email_sent_at?: string | null
          invoiced?: boolean
          invoiced_at?: string | null
          invoiced_by?: string | null
          shoot_date?: string | null
          shoot_duration?: Database["public"]["Enums"]["duration_type"]
          shoot_name?: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_ex_vat?: number | null
          total_inc_vat?: number | null
          track_number?: string
          updated_at?: string
          vat_amount?: number | null
          xero_invoice_id?: string | null
        }
        Relationships: []
      }
      email_events: {
        Row: {
          booking_id: string
          booking_version: string
          created_at: string
          error_message: string | null
          event_type: Database["public"]["Enums"]["email_event_type"]
          id: string
          provider_message_id: string | null
          recipient_email: string
          recipient_user_id: string | null
          status: string
        }
        Insert: {
          booking_id: string
          booking_version: string
          created_at?: string
          error_message?: string | null
          event_type: Database["public"]["Enums"]["email_event_type"]
          id?: string
          provider_message_id?: string | null
          recipient_email: string
          recipient_user_id?: string | null
          status: string
        }
        Update: {
          booking_id?: string
          booking_version?: string
          created_at?: string
          error_message?: string | null
          event_type?: Database["public"]["Enums"]["email_event_type"]
          id?: string
          provider_message_id?: string | null
          recipient_email?: string
          recipient_user_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      gear: {
        Row: {
          bundle_contents: string | null
          category: Database["public"]["Enums"]["gear_category"]
          created_at: string
          full_day_price: number
          half_day_price: number
          id: string
          is_active: boolean
          is_bundle: boolean
          name: string
          updated_at: string
        }
        Insert: {
          bundle_contents?: string | null
          category: Database["public"]["Enums"]["gear_category"]
          created_at?: string
          full_day_price: number
          half_day_price: number
          id?: string
          is_active?: boolean
          is_bundle?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          bundle_contents?: string | null
          category?: Database["public"]["Enums"]["gear_category"]
          created_at?: string
          full_day_price?: number
          half_day_price?: number
          id?: string
          is_active?: boolean
          is_bundle?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_link: string | null
          booking_id: string | null
          created_at: string
          id: string
          is_read: boolean
          message: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Insert: {
          action_link?: string | null
          booking_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          action_link?: string | null
          booking_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          first_name: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      account_managers_public: {
        Row: {
          first_name: string | null
          full_name: string | null
          user_id: string | null
        }
        Relationships: []
      }
      analytics_financials_monthly: {
        Row: {
          avg_booking_value: number | null
          booking_count: number | null
          month: string | null
          revenue_ex_vat: number | null
          revenue_inc_vat: number | null
        }
        Relationships: []
      }
      analytics_gear_usage: {
        Row: {
          approved_usage: number | null
          declined_usage: number | null
          gear_id: string | null
          gear_name: string | null
          is_bundle: boolean | null
          last_used_date: string | null
          needs_date_usage: number | null
          pending_usage: number | null
          usage_count: number | null
        }
        Relationships: []
      }
      analytics_staff_counts: {
        Row: {
          approved_count: number | null
          declined_count: number | null
          display_name: string | null
          needs_date_count: number | null
          pending_count: number | null
          role_type: string | null
          total_bookings: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_financial_analytics_monthly: {
        Args: never
        Returns: {
          avg_booking_value: number
          booking_count: number
          month: string
          revenue_ex_vat: number
          revenue_inc_vat: number
        }[]
      }
      get_gear_analytics: {
        Args: never
        Returns: {
          approved_usage: number
          declined_usage: number
          gear_id: string
          gear_name: string
          is_bundle: boolean
          last_used_date: string
          needs_date_usage: number
          pending_usage: number
          usage_count: number
        }[]
      }
      get_staff_analytics: {
        Args: never
        Returns: {
          approved_count: number
          declined_count: number
          display_name: string
          needs_date_count: number
          pending_count: number
          role_type: string
          total_bookings: number
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      provision_user: {
        Args: {
          _first_name?: string
          _full_name?: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "content_creator" | "account_manager" | "admin"
      booking_status:
        | "pending_approval"
        | "approved"
        | "declined"
        | "needs_confirmation"
        | "confirmed"
        | "completed"
        | "cancelled"
      decline_reason: "no_budget" | "out_of_budget" | "cancelled"
      duration_type: "half_day" | "full_day"
      email_event_type:
        | "booking_submitted_am_approval"
        | "booking_approved_cc_notify"
        | "booking_declined_cc_notify"
        | "booking_needs_confirmation_cc_notify"
        | "booking_updated_reapproval_am"
        | "xero_draft_created_admin_notify"
        | "email_send_failed_alert"
      gear_category:
        | "cameras"
        | "lenses"
        | "audio"
        | "monitors"
        | "lights"
        | "power_gimbals_wireless"
        | "stands_backdrops"
        | "bundles"
      notification_type:
        | "booking_submitted_approval"
        | "booking_approved"
        | "booking_declined"
        | "booking_needs_confirmation"
        | "booking_updated_reapproval"
        | "xero_draft_created"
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
      app_role: ["content_creator", "account_manager", "admin"],
      booking_status: [
        "pending_approval",
        "approved",
        "declined",
        "needs_confirmation",
        "confirmed",
        "completed",
        "cancelled",
      ],
      decline_reason: ["no_budget", "out_of_budget", "cancelled"],
      duration_type: ["half_day", "full_day"],
      email_event_type: [
        "booking_submitted_am_approval",
        "booking_approved_cc_notify",
        "booking_declined_cc_notify",
        "booking_needs_confirmation_cc_notify",
        "booking_updated_reapproval_am",
        "xero_draft_created_admin_notify",
        "email_send_failed_alert",
      ],
      gear_category: [
        "cameras",
        "lenses",
        "audio",
        "monitors",
        "lights",
        "power_gimbals_wireless",
        "stands_backdrops",
        "bundles",
      ],
      notification_type: [
        "booking_submitted_approval",
        "booking_approved",
        "booking_declined",
        "booking_needs_confirmation",
        "booking_updated_reapproval",
        "xero_draft_created",
      ],
    },
  },
} as const
