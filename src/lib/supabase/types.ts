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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          category: string
          certificate_media_id: string | null
          created_at: string
          credential_url: string | null
          description: string | null
          display_order: number
          id: string
          issued_date: string | null
          issuer: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          certificate_media_id?: string | null
          created_at?: string
          credential_url?: string | null
          description?: string | null
          display_order?: number
          id?: string
          issued_date?: string | null
          issuer: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          certificate_media_id?: string | null
          created_at?: string
          credential_url?: string | null
          description?: string | null
          display_order?: number
          id?: string
          issued_date?: string | null
          issuer?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "achievements_certificate_media_id_fkey"
            columns: ["certificate_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_logs: {
        Row: {
          action: string
          admin_user_id: string | null
          created_at: string
          diff: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id?: string | null
          created_at?: string
          diff?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          summary: string
        }
        Update: {
          action?: string
          admin_user_id?: string | null
          created_at?: string
          diff?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          summary?: string
        }
        Relationships: []
      }
      admins: {
        Row: {
          created_at: string
          email: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          entity_id: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          path: string
          referrer: string | null
          session_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          path: string
          referrer?: string | null
          session_hash?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          path?: string
          referrer?: string | null
          session_hash?: string | null
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          content_html: string
          content_json: NonNullable<Json>
          cover_media_id: string | null
          created_at: string
          excerpt: string
          id: string
          published_at: string | null
          reading_time_minutes: number | null
          slug: string
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_html?: string
          content_json?: NonNullable<Json>
          cover_media_id?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          published_at?: string | null
          reading_time_minutes?: number | null
          slug: string
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          content_html?: string
          content_json?: NonNullable<Json>
          cover_media_id?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          published_at?: string | null
          reading_time_minutes?: number | null
          slug?: string
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          is_archived: boolean
          is_read: boolean
          message: string
          sender_email: string
          sender_name: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          is_archived?: boolean
          is_read?: boolean
          message: string
          sender_email: string
          sender_name: string
          subject?: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          is_archived?: boolean
          is_read?: boolean
          message?: string
          sender_email?: string
          sender_name?: string
          subject?: string
        }
        Relationships: []
      }
      currently_exploring: {
        Row: {
          created_at: string
          description: string
          display_order: number
          icon_key: string | null
          id: string
          progress_label: string | null
          resource_url: string | null
          status: string
          title: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          display_order?: number
          icon_key?: string | null
          id?: string
          progress_label?: string | null
          resource_url?: string | null
          status?: string
          title: string
          topic?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          display_order?: number
          icon_key?: string | null
          id?: string
          progress_label?: string | null
          resource_url?: string | null
          status?: string
          title?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      education: {
        Row: {
          coursework: string[]
          created_at: string
          degree: string
          description: string | null
          display_order: number
          end_date: string | null
          field_of_study: string | null
          grade_label: string | null
          id: string
          institution: string
          is_current: boolean
          location: string | null
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          coursework?: string[]
          created_at?: string
          degree: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          field_of_study?: string | null
          grade_label?: string | null
          id?: string
          institution: string
          is_current?: boolean
          location?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          coursework?: string[]
          created_at?: string
          degree?: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          field_of_study?: string | null
          grade_label?: string | null
          id?: string
          institution?: string
          is_current?: boolean
          location?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      experience: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          end_date: string | null
          experience_type: string
          highlights: string[]
          id: string
          is_current: boolean
          location: string | null
          organization: string
          role_title: string
          start_date: string
          status: string
          technologies: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          experience_type: string
          highlights?: string[]
          id?: string
          is_current?: boolean
          location?: string | null
          organization: string
          role_title: string
          start_date: string
          status?: string
          technologies?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          experience_type?: string
          highlights?: string[]
          id?: string
          is_current?: boolean
          location?: string | null
          organization?: string
          role_title?: string
          start_date?: string
          status?: string
          technologies?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      media_assets: {
        Row: {
          alt_text: string | null
          category: string
          created_at: string
          file_name: string
          height: number | null
          id: string
          is_public: boolean
          mime_type: string
          size_bytes: number
          storage_bucket: string
          storage_path: string
          updated_at: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          category?: string
          created_at?: string
          file_name: string
          height?: number | null
          id?: string
          is_public?: boolean
          mime_type: string
          size_bytes: number
          storage_bucket?: string
          storage_path: string
          updated_at?: string
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          category?: string
          created_at?: string
          file_name?: string
          height?: number | null
          id?: string
          is_public?: boolean
          mime_type?: string
          size_bytes?: number
          storage_bucket?: string
          storage_path?: string
          updated_at?: string
          width?: number | null
        }
        Relationships: []
      }
      navigation_items: {
        Row: {
          created_at: string
          display_order: number
          href: string
          id: string
          is_enabled: boolean
          is_external: boolean
          label: string
          location: string
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          href: string
          id?: string
          is_enabled?: boolean
          is_external?: boolean
          label: string
          location?: string
          stage: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          href?: string
          id?: string
          is_enabled?: boolean
          is_external?: boolean
          label?: string
          location?: string
          stage?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          about_markdown: string
          availability_status: string
          availability_text: string | null
          avatar_media_id: string | null
          created_at: string
          email: string | null
          full_name: string
          headline: string
          id: string
          interests: string[]
          learning_goals: string[]
          location: string | null
          short_bio: string
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          about_markdown?: string
          availability_status?: string
          availability_text?: string | null
          avatar_media_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          headline: string
          id?: string
          interests?: string[]
          learning_goals?: string[]
          location?: string | null
          short_bio: string
          stage: string
          updated_at?: string
        }
        Update: {
          about_markdown?: string
          availability_status?: string
          availability_text?: string | null
          avatar_media_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          headline?: string
          id?: string
          interests?: string[]
          learning_goals?: string[]
          location?: string | null
          short_bio?: string
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_media_id_fkey"
            columns: ["avatar_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      project_media: {
        Row: {
          alt_text: string | null
          caption: string | null
          created_at: string
          display_order: number
          id: string
          is_cover: boolean
          media_asset_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_cover?: boolean
          media_asset_id: string
          project_id: string
        }
        Update: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_cover?: boolean
          media_asset_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_media_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          category: string
          challenges: string | null
          cover_media_id: string | null
          created_at: string
          description: string
          display_order: number
          features: string[]
          github_url: string | null
          id: string
          is_featured: boolean
          live_url: string | null
          objectives: string | null
          outcomes: string | null
          published_at: string | null
          slug: string
          status: string
          summary: string
          technologies: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          challenges?: string | null
          cover_media_id?: string | null
          created_at?: string
          description?: string
          display_order?: number
          features?: string[]
          github_url?: string | null
          id?: string
          is_featured?: boolean
          live_url?: string | null
          objectives?: string | null
          outcomes?: string | null
          published_at?: string | null
          slug: string
          status?: string
          summary: string
          technologies?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          challenges?: string | null
          cover_media_id?: string | null
          created_at?: string
          description?: string
          display_order?: number
          features?: string[]
          github_url?: string | null
          id?: string
          is_featured?: boolean
          live_url?: string | null
          objectives?: string | null
          outcomes?: string | null
          published_at?: string | null
          slug?: string
          status?: string
          summary?: string
          technologies?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      resume_assets: {
        Row: {
          created_at: string
          download_count: number
          id: string
          is_active: boolean
          media_asset_id: string
          status: string
          title: string
          updated_at: string
          version_label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          download_count?: number
          id?: string
          is_active?: boolean
          media_asset_id: string
          status?: string
          title: string
          updated_at?: string
          version_label: string
        }
        Update: {
          created_at?: string
          download_count?: number
          id?: string
          is_active?: boolean
          media_asset_id?: string
          status?: string
          title?: string
          updated_at?: string
          version_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "resume_assets_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      site_sections: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_enabled: boolean
          section_key: string
          stage: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_enabled?: boolean
          section_key: string
          stage: string
          title: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_enabled?: boolean
          section_key?: string
          stage?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          active_theme_slug: string
          analytics_enabled: boolean
          contact_enabled: boolean
          created_at: string
          favicon_media_id: string | null
          footer_text: string | null
          github_username: string | null
          id: string
          og_image_media_id: string | null
          seo_metadata: NonNullable<Json>
          site_description: string
          site_title: string
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_theme_slug?: string
          analytics_enabled?: boolean
          contact_enabled?: boolean
          created_at?: string
          favicon_media_id?: string | null
          footer_text?: string | null
          github_username?: string | null
          id?: string
          og_image_media_id?: string | null
          seo_metadata?: NonNullable<Json>
          site_description?: string
          site_title: string
          stage: string
          updated_at?: string
        }
        Update: {
          active_theme_slug?: string
          analytics_enabled?: boolean
          contact_enabled?: boolean
          created_at?: string
          favicon_media_id?: string | null
          footer_text?: string | null
          github_username?: string | null
          id?: string
          og_image_media_id?: string | null
          seo_metadata?: NonNullable<Json>
          site_description?: string
          site_title?: string
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_settings_favicon_media_id_fkey"
            columns: ["favicon_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_settings_og_image_media_id_fkey"
            columns: ["og_image_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          name: string
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          name: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          name?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      skills: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          display_order: number
          icon_key: string | null
          id: string
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          display_order?: number
          icon_key?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          display_order?: number
          icon_key?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      social_links: {
        Row: {
          created_at: string
          display_order: number
          icon_key: string | null
          id: string
          label: string
          platform: string
          status: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          icon_key?: string | null
          id?: string
          label: string
          platform: string
          status?: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number
          icon_key?: string | null
          id?: string
          label?: string
          platform?: string
          status?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      themes: {
        Row: {
          created_at: string
          dark_tokens: NonNullable<Json>
          default_mode: string
          id: string
          is_preset: boolean
          layout_tokens: NonNullable<Json>
          light_tokens: NonNullable<Json>
          name: string
          slug: string
          stage: string
          typography: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dark_tokens?: NonNullable<Json>
          default_mode?: string
          id?: string
          is_preset?: boolean
          layout_tokens?: NonNullable<Json>
          light_tokens?: NonNullable<Json>
          name: string
          slug: string
          stage: string
          typography?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          dark_tokens?: NonNullable<Json>
          default_mode?: string
          id?: string
          is_preset?: boolean
          layout_tokens?: NonNullable<Json>
          light_tokens?: NonNullable<Json>
          name?: string
          slug?: string
          stage?: string
          typography?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      publish_navigation_items: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      publish_profile: { Args: Record<PropertyKey, never>; Returns: undefined }
      publish_site_config: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      publish_site_sections: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      set_active_resume: { Args: { p_id: string }; Returns: undefined }
      publish_theme: { Args: { p_slug: string }; Returns: undefined }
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
