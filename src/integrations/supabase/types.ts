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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ambassador_communities: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          name: string
          state: string | null
          updated_at: string
          whatsapp_url: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name: string
          state?: string | null
          updated_at?: string
          whatsapp_url?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name?: string
          state?: string | null
          updated_at?: string
          whatsapp_url?: string | null
        }
        Relationships: []
      }
      ambassadors: {
        Row: {
          ambassador_code: string
          blood_group: string | null
          community_id: string | null
          consent: boolean
          created_at: string
          donated_before: boolean
          email: string | null
          full_name: string
          id: string
          last_donation_date: string | null
          lga: string | null
          notes: string | null
          phone: string
          preferred_donation_state: string | null
          registering_under: string
          school: string | null
          state: string | null
          updated_at: string
          willing_to_donate: boolean
        }
        Insert: {
          ambassador_code?: string
          blood_group?: string | null
          community_id?: string | null
          consent?: boolean
          created_at?: string
          donated_before?: boolean
          email?: string | null
          full_name: string
          id?: string
          last_donation_date?: string | null
          lga?: string | null
          notes?: string | null
          phone: string
          preferred_donation_state?: string | null
          registering_under?: string
          school?: string | null
          state?: string | null
          updated_at?: string
          willing_to_donate?: boolean
        }
        Update: {
          ambassador_code?: string
          blood_group?: string | null
          community_id?: string | null
          consent?: boolean
          created_at?: string
          donated_before?: boolean
          email?: string | null
          full_name?: string
          id?: string
          last_donation_date?: string | null
          lga?: string | null
          notes?: string | null
          phone?: string
          preferred_donation_state?: string | null
          registering_under?: string
          school?: string | null
          state?: string | null
          updated_at?: string
          willing_to_donate?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ambassadors_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "ambassador_communities"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_requests: {
        Row: {
          blood_type: string
          contact_person: string
          created_at: string
          hospital_name: string
          id: string
          latitude: number | null
          lga: string | null
          location: string
          longitude: number | null
          n8n_error: string | null
          n8n_hospital_id: string | null
          n8n_matched_count: number | null
          n8n_response: Json | null
          n8n_sent_at: string | null
          n8n_status: string | null
          patient_name: string | null
          payment_amount_ngn: number
          payment_reference: string | null
          payment_status: string
          phone: string
          requester_type: string
          state: string | null
          status: string
          units: number
          updated_at: string
          urgency: string
        }
        Insert: {
          blood_type: string
          contact_person: string
          created_at?: string
          hospital_name: string
          id?: string
          latitude?: number | null
          lga?: string | null
          location: string
          longitude?: number | null
          n8n_error?: string | null
          n8n_hospital_id?: string | null
          n8n_matched_count?: number | null
          n8n_response?: Json | null
          n8n_sent_at?: string | null
          n8n_status?: string | null
          patient_name?: string | null
          payment_amount_ngn?: number
          payment_reference?: string | null
          payment_status?: string
          phone: string
          requester_type?: string
          state?: string | null
          status?: string
          units: number
          updated_at?: string
          urgency: string
        }
        Update: {
          blood_type?: string
          contact_person?: string
          created_at?: string
          hospital_name?: string
          id?: string
          latitude?: number | null
          lga?: string | null
          location?: string
          longitude?: number | null
          n8n_error?: string | null
          n8n_hospital_id?: string | null
          n8n_matched_count?: number | null
          n8n_response?: Json | null
          n8n_sent_at?: string | null
          n8n_status?: string | null
          patient_name?: string | null
          payment_amount_ngn?: number
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          requester_type?: string
          state?: string | null
          status?: string
          units?: number
          updated_at?: string
          urgency?: string
        }
        Relationships: []
      }
      donor_registrations: {
        Row: {
          address: string | null
          availability: string
          blood_type: string
          city: string
          consent: boolean
          created_at: string
          donor_code: string
          email: string | null
          full_name: string
          gender: string | null
          id: string
          last_donation_date: string | null
          latitude: number | null
          longitude: number | null
          phone: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          availability: string
          blood_type: string
          city: string
          consent?: boolean
          created_at?: string
          donor_code?: string
          email?: string | null
          full_name: string
          gender?: string | null
          id?: string
          last_donation_date?: string | null
          latitude?: number | null
          longitude?: number | null
          phone: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          availability?: string
          blood_type?: string
          city?: string
          consent?: boolean
          created_at?: string
          donor_code?: string
          email?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          last_donation_date?: string | null
          latitude?: number | null
          longitude?: number | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          body: string
          created_at: string
          error: string | null
          id: string
          institution_account_id: string | null
          status: string
          subject: string
          template: string
          to_email: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          error?: string | null
          id?: string
          institution_account_id?: string | null
          status?: string
          subject: string
          template: string
          to_email: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          error?: string | null
          id?: string
          institution_account_id?: string | null
          status?: string
          subject?: string
          template?: string
          to_email?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_log_institution_account_id_fkey"
            columns: ["institution_account_id"]
            isOneToOne: false
            referencedRelation: "institution_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      hospitals: {
        Row: {
          created_at: string
          hospital_code: string
          id: string
          is_registered: boolean
          lga: string | null
          n8n_hospital_id: string | null
          name: string
          state: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          hospital_code?: string
          id?: string
          is_registered?: boolean
          lga?: string | null
          n8n_hospital_id?: string | null
          name: string
          state: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          hospital_code?: string
          id?: string
          is_registered?: boolean
          lga?: string | null
          n8n_hospital_id?: string | null
          name?: string
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      institution_accounts: {
        Row: {
          access_code: string
          address: string | null
          bed_count: number | null
          contact_person: string
          created_at: string
          email: string
          id: string
          institution_code: string
          institution_name: string
          institution_type: string
          interview_at: string | null
          lga: string
          mobilisations_used: number
          monthly_fee_ngn: number
          next_billing_at: string | null
          notes: string | null
          phone: string
          plan_code: string
          proposal_sent_at: string | null
          state: string
          status: string
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
        }
        Insert: {
          access_code?: string
          address?: string | null
          bed_count?: number | null
          contact_person: string
          created_at?: string
          email: string
          id?: string
          institution_code?: string
          institution_name: string
          institution_type: string
          interview_at?: string | null
          lga: string
          mobilisations_used?: number
          monthly_fee_ngn?: number
          next_billing_at?: string | null
          notes?: string | null
          phone: string
          plan_code?: string
          proposal_sent_at?: string | null
          state: string
          status?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Update: {
          access_code?: string
          address?: string | null
          bed_count?: number | null
          contact_person?: string
          created_at?: string
          email?: string
          id?: string
          institution_code?: string
          institution_name?: string
          institution_type?: string
          interview_at?: string | null
          lga?: string
          mobilisations_used?: number
          monthly_fee_ngn?: number
          next_billing_at?: string | null
          notes?: string | null
          phone?: string
          plan_code?: string
          proposal_sent_at?: string | null
          state?: string
          status?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          base_url: string | null
          created_at: string
          enabled: boolean
          extra: Json
          id: string
          label: string | null
          provider: string
          updated_at: string
          webhook_url: string | null
        }
        Insert: {
          base_url?: string | null
          created_at?: string
          enabled?: boolean
          extra?: Json
          id?: string
          label?: string | null
          provider: string
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          base_url?: string | null
          created_at?: string
          enabled?: boolean
          extra?: Json
          id?: string
          label?: string | null
          provider?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: []
      }
      news_posts: {
        Row: {
          body: string | null
          category: string
          created_at: string
          drive_url: string | null
          id: string
          image_url: string | null
          published: boolean
          published_at: string
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          category?: string
          created_at?: string
          drive_url?: string | null
          id?: string
          image_url?: string | null
          published?: boolean
          published_at?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          drive_url?: string | null
          id?: string
          image_url?: string | null
          published?: boolean
          published_at?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      partner_inquiries: {
        Row: {
          contact_person: string
          created_at: string
          email: string
          id: string
          message: string | null
          organization: string
          partnership_type: string
          phone: string
          updated_at: string
        }
        Insert: {
          contact_person: string
          created_at?: string
          email: string
          id?: string
          message?: string | null
          organization: string
          partnership_type: string
          phone: string
          updated_at?: string
        }
        Update: {
          contact_person?: string
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          organization?: string
          partnership_type?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_ngn: number
          blood_request_id: string | null
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          institution_account_id: string | null
          paid_at: string | null
          payer_contact: string | null
          payer_name: string | null
          provider: string
          provider_transaction_id: string | null
          purpose: string
          reference: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_ngn: number
          blood_request_id?: string | null
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          institution_account_id?: string | null
          paid_at?: string | null
          payer_contact?: string | null
          payer_name?: string | null
          provider?: string
          provider_transaction_id?: string | null
          purpose: string
          reference: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_ngn?: number
          blood_request_id?: string | null
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          institution_account_id?: string | null
          paid_at?: string | null
          payer_contact?: string | null
          payer_name?: string | null
          provider?: string
          provider_transaction_id?: string | null
          purpose?: string
          reference?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_blood_request_id_fkey"
            columns: ["blood_request_id"]
            isOneToOne: false
            referencedRelation: "blood_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_institution_account_id_fkey"
            columns: ["institution_account_id"]
            isOneToOne: false
            referencedRelation: "institution_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          label: string
          mobilisations: number
          monthly_fee_ngn: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          label: string
          mobilisations: number
          monthly_fee_ngn: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          label?: string
          mobilisations?: number
          monthly_fee_ngn?: number
          sort_order?: number
          updated_at?: string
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
      [_ in never]: never
    }
    Functions: {
      donor_login: {
        Args: { p_code: string; p_phone: string }
        Returns: {
          availability: string
          blood_type: string
          city: string
          created_at: string
          donor_code: string
          email: string
          full_name: string
          last_donation_date: string
          phone: string
        }[]
      }
      donor_update_profile: {
        Args: {
          p_availability: string
          p_city: string
          p_code: string
          p_last_donation_date: string
          p_new_phone: string
          p_phone: string
        }
        Returns: {
          availability: string
          blood_type: string
          city: string
          created_at: string
          donor_code: string
          email: string
          full_name: string
          last_donation_date: string
          phone: string
        }[]
      }
      register_ambassador: {
        Args: {
          p_blood_group: string
          p_community_id: string
          p_consent: boolean
          p_donated_before: boolean
          p_email: string
          p_full_name: string
          p_last_donation_date: string
          p_lga: string
          p_phone: string
          p_preferred_donation_state: string
          p_registering_under: string
          p_school: string
          p_state: string
          p_willing_to_donate: boolean
        }
        Returns: {
          ambassador_code: string
          community_name: string
          whatsapp_url: string
        }[]
      }
      register_donor: {
        Args: {
          p_address: string
          p_availability: string
          p_blood_type: string
          p_city: string
          p_email: string
          p_full_name: string
          p_gender: string
          p_last_donation_date: string
          p_latitude: number
          p_longitude: number
          p_phone: string
        }
        Returns: string
      }
      track_request: {
        Args: { p_query: string }
        Returns: {
          alert_sent_at: string
          alert_status: string
          blood_type: string
          created_at: string
          donors_contacted: number
          hospital_name: string
          location: string
          payment_status: string
          reference: string
          status: string
          units: number
          urgency: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "staff" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "staff", "user"],
    },
  },
} as const
