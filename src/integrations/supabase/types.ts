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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          created_at: string
          event_type: string
          id: string
          job_id: string | null
          message: string
          metadata: NonNullable<Json>
          severity: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          job_id?: string | null
          message: string
          metadata?: NonNullable<Json>
          severity?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          job_id?: string | null
          message?: string
          metadata?: NonNullable<Json>
          severity?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "publication_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      connected_accounts: {
        Row: {
          connected_at: string | null
          created_at: string
          external_account_id: string | null
          external_account_name: string | null
          id: string
          last_error: string | null
          last_refreshed_at: string | null
          provider: string
          scopes: string[]
          status: string
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          created_at?: string
          external_account_id?: string | null
          external_account_name?: string | null
          id?: string
          last_error?: string | null
          last_refreshed_at?: string | null
          provider: string
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string | null
          created_at?: string
          external_account_id?: string | null
          external_account_name?: string | null
          id?: string
          last_error?: string | null
          last_refreshed_at?: string | null
          provider?: string
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      provider_tokens: {
        Row: {
          access_token_ciphertext: string
          connected_account_id: string
          created_at: string
          encryption_iv: string
          id: string
          refresh_token_ciphertext: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token_ciphertext: string
          connected_account_id: string
          created_at?: string
          encryption_iv: string
          id?: string
          refresh_token_ciphertext?: string | null
          updated_at?: string
        }
        Update: {
          access_token_ciphertext?: string
          connected_account_id?: string
          created_at?: string
          encryption_iv?: string
          id?: string
          refresh_token_ciphertext?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_tokens_connected_account_id_fkey"
            columns: ["connected_account_id"]
            isOneToOne: true
            referencedRelation: "connected_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      publication_jobs: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          manual_retry: boolean
          max_attempts: number
          next_retry_at: string | null
          platform: string
          scheduled_for: string | null
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
          video_id: string
          workflow_run_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          manual_retry?: boolean
          max_attempts?: number
          next_retry_at?: string | null
          platform: string
          scheduled_for?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_id: string
          workflow_run_id?: string | null
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          manual_retry?: boolean
          max_attempts?: number
          next_retry_at?: string | null
          platform?: string
          scheduled_for?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_id?: string
          workflow_run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "publication_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      publication_results: {
        Row: {
          attempt_number: number
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          job_id: string
          platform: string
          provider_metadata: NonNullable<Json>
          published_at: string | null
          remote_post_id: string | null
          remote_url: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_number: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          job_id: string
          platform: string
          provider_metadata?: NonNullable<Json>
          published_at?: string | null
          remote_post_id?: string | null
          remote_url?: string | null
          status: string
          user_id: string
        }
        Update: {
          attempt_number?: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          job_id?: string
          platform?: string
          provider_metadata?: NonNullable<Json>
          published_at?: string | null
          remote_post_id?: string | null
          remote_url?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "publication_results_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "publication_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          automation_paused: boolean
          caption_template: string
          created_at: string
          daily_cap: number
          drive_parent_folder_id: string
          emergency_stop: boolean
          id: string
          instagram_daily_cap: number
          instagram_enabled: boolean
          last_polled_at: string | null
          poll_interval_minutes: number
          timezone: string
          title_template: string
          updated_at: string
          user_id: string
          youtube_daily_cap: number
          youtube_enabled: boolean
          youtube_privacy: string
          youtube_tags: string[]
        }
        ComputedFields: never
        Insert: {
          automation_paused?: boolean
          caption_template?: string
          created_at?: string
          daily_cap?: number
          drive_parent_folder_id?: string
          emergency_stop?: boolean
          id?: string
          instagram_daily_cap?: number
          instagram_enabled?: boolean
          last_polled_at?: string | null
          poll_interval_minutes?: number
          timezone?: string
          title_template?: string
          updated_at?: string
          user_id: string
          youtube_daily_cap?: number
          youtube_enabled?: boolean
          youtube_privacy?: string
          youtube_tags?: string[]
        }
        Update: {
          automation_paused?: boolean
          caption_template?: string
          created_at?: string
          daily_cap?: number
          drive_parent_folder_id?: string
          emergency_stop?: boolean
          id?: string
          instagram_daily_cap?: number
          instagram_enabled?: boolean
          last_polled_at?: string | null
          poll_interval_minutes?: number
          timezone?: string
          title_template?: string
          updated_at?: string
          user_id?: string
          youtube_daily_cap?: number
          youtube_enabled?: boolean
          youtube_privacy?: string
          youtube_tags?: string[]
        }
        Relationships: []
      }
      source_folders: {
        Row: {
          created_at: string
          drive_folder_id: string
          id: string
          is_root: boolean
          last_listed_at: string | null
          name: string
          parent_drive_folder_id: string | null
          path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drive_folder_id: string
          id?: string
          is_root?: boolean
          last_listed_at?: string | null
          name: string
          parent_drive_folder_id?: string | null
          path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          drive_folder_id?: string
          id?: string
          is_root?: boolean
          last_listed_at?: string | null
          name?: string
          parent_drive_folder_id?: string | null
          path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          created_at: string
          detected_at: string
          drive_file_id: string
          drive_modified_time: string | null
          id: string
          md5_checksum: string | null
          mime_type: string
          name: string
          size_bytes: number | null
          source_folder_id: string | null
          thumbnail_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detected_at?: string
          drive_file_id: string
          drive_modified_time?: string | null
          id?: string
          md5_checksum?: string | null
          mime_type: string
          name: string
          size_bytes?: number | null
          source_folder_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detected_at?: string
          drive_file_id?: string
          drive_modified_time?: string | null
          id?: string
          md5_checksum?: string | null
          mime_type?: string
          name?: string
          size_bytes?: number | null
          source_folder_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_source_folder_id_fkey"
            columns: ["source_folder_id"]
            isOneToOne: false
            referencedRelation: "source_folders"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const