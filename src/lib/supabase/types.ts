export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ContentStatus = "draft" | "published" | "archived";
export type ConfigStage = "draft" | "published";

export type Database = {
  public: {
    Tables: {
      admins: {
        Row: {
          user_id: string;
          email: string;
          role: "owner";
          created_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          role?: "owner";
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          role?: "owner";
          created_at?: string;
        };
        Relationships: [];
      };
      media_assets: {
        Row: {
          id: string;
          storage_bucket: "portfolio-public" | "portfolio-private";
          storage_path: string;
          file_name: string;
          mime_type: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
          size_bytes: number;
          width: number | null;
          height: number | null;
          alt_text: string | null;
          category: "profile" | "project" | "certificate" | "blog" | "resume" | "general";
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          storage_bucket?: "portfolio-public" | "portfolio-private";
          storage_path: string;
          file_name: string;
          mime_type: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
          size_bytes: number;
          width?: number | null;
          height?: number | null;
          alt_text?: string | null;
          category?: "profile" | "project" | "certificate" | "blog" | "resume" | "general";
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          storage_bucket?: "portfolio-public" | "portfolio-private";
          storage_path?: string;
          file_name?: string;
          mime_type?: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
          size_bytes?: number;
          width?: number | null;
          height?: number | null;
          alt_text?: string | null;
          category?: "profile" | "project" | "certificate" | "blog" | "resume" | "general";
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          stage: ConfigStage;
          full_name: string;
          headline: string;
          short_bio: string;
          about_markdown: string;
          location: string | null;
          email: string | null;
          availability_status: "open" | "limited" | "unavailable" | "hidden";
          availability_text: string | null;
          avatar_media_id: string | null;
          interests: string[];
          learning_goals: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          stage: ConfigStage;
          full_name: string;
          headline: string;
          short_bio: string;
          about_markdown?: string;
          location?: string | null;
          email?: string | null;
          availability_status?: "open" | "limited" | "unavailable" | "hidden";
          availability_text?: string | null;
          avatar_media_id?: string | null;
          interests?: string[];
          learning_goals?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          stage?: ConfigStage;
          full_name?: string;
          headline?: string;
          short_bio?: string;
          about_markdown?: string;
          location?: string | null;
          email?: string | null;
          availability_status?: "open" | "limited" | "unavailable" | "hidden";
          availability_text?: string | null;
          avatar_media_id?: string | null;
          interests?: string[];
          learning_goals?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      themes: {
        Row: {
          id: string;
          slug: string;
          stage: ConfigStage;
          name: string;
          is_preset: boolean;
          default_mode: "light" | "dark" | "system";
          light_tokens: Json;
          dark_tokens: Json;
          typography: Json;
          layout_tokens: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          stage: ConfigStage;
          name: string;
          is_preset?: boolean;
          default_mode?: "light" | "dark" | "system";
          light_tokens?: Json;
          dark_tokens?: Json;
          typography?: Json;
          layout_tokens?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          stage?: ConfigStage;
          name?: string;
          is_preset?: boolean;
          default_mode?: "light" | "dark" | "system";
          light_tokens?: Json;
          dark_tokens?: Json;
          typography?: Json;
          layout_tokens?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          id: string;
          stage: ConfigStage;
          site_title: string;
          site_description: string;
          favicon_media_id: string | null;
          og_image_media_id: string | null;
          active_theme_slug: string;
          footer_text: string | null;
          github_username: string | null;
          analytics_enabled: boolean;
          contact_enabled: boolean;
          seo_metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          stage: ConfigStage;
          site_title: string;
          site_description?: string;
          favicon_media_id?: string | null;
          og_image_media_id?: string | null;
          active_theme_slug?: string;
          footer_text?: string | null;
          github_username?: string | null;
          analytics_enabled?: boolean;
          contact_enabled?: boolean;
          seo_metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          stage?: ConfigStage;
          site_title?: string;
          site_description?: string;
          favicon_media_id?: string | null;
          og_image_media_id?: string | null;
          active_theme_slug?: string;
          footer_text?: string | null;
          github_username?: string | null;
          analytics_enabled?: boolean;
          contact_enabled?: boolean;
          seo_metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_sections: {
        Row: {
          id: string;
          section_key: string;
          stage: ConfigStage;
          title: string;
          description: string | null;
          display_order: number;
          is_enabled: boolean;
          config: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          section_key: string;
          stage: ConfigStage;
          title: string;
          description?: string | null;
          display_order?: number;
          is_enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          section_key?: string;
          stage?: ConfigStage;
          title?: string;
          description?: string | null;
          display_order?: number;
          is_enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      navigation_items: {
        Row: {
          id: string;
          stage: ConfigStage;
          location: "header" | "footer";
          label: string;
          href: string;
          is_external: boolean;
          display_order: number;
          is_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          stage: ConfigStage;
          location?: "header" | "footer";
          label: string;
          href: string;
          is_external?: boolean;
          display_order?: number;
          is_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          stage?: ConfigStage;
          location?: "header" | "footer";
          label?: string;
          href?: string;
          is_external?: boolean;
          display_order?: number;
          is_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          slug: string;
          title: string;
          summary: string;
          description: string;
          objectives: string | null;
          challenges: string | null;
          outcomes: string | null;
          features: string[];
          technologies: string[];
          category: string;
          github_url: string | null;
          live_url: string | null;
          cover_media_id: string | null;
          is_featured: boolean;
          display_order: number;
          status: ContentStatus;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          summary: string;
          description?: string;
          objectives?: string | null;
          challenges?: string | null;
          outcomes?: string | null;
          features?: string[];
          technologies?: string[];
          category?: string;
          github_url?: string | null;
          live_url?: string | null;
          cover_media_id?: string | null;
          is_featured?: boolean;
          display_order?: number;
          status?: ContentStatus;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          summary?: string;
          description?: string;
          objectives?: string | null;
          challenges?: string | null;
          outcomes?: string | null;
          features?: string[];
          technologies?: string[];
          category?: string;
          github_url?: string | null;
          live_url?: string | null;
          cover_media_id?: string | null;
          is_featured?: boolean;
          display_order?: number;
          status?: ContentStatus;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_media: {
        Row: {
          id: string;
          project_id: string;
          media_asset_id: string;
          caption: string | null;
          alt_text: string | null;
          is_cover: boolean;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          media_asset_id: string;
          caption?: string | null;
          alt_text?: string | null;
          is_cover?: boolean;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          media_asset_id?: string;
          caption?: string | null;
          alt_text?: string | null;
          is_cover?: boolean;
          display_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      skill_categories: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          description?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          id: string;
          category_id: string;
          name: string;
          icon_key: string | null;
          description: string | null;
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          name: string;
          icon_key?: string | null;
          description?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          name?: string;
          icon_key?: string | null;
          description?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      education: {
        Row: {
          id: string;
          institution: string;
          degree: string;
          field_of_study: string | null;
          location: string | null;
          start_date: string;
          end_date: string | null;
          is_current: boolean;
          grade_label: string | null;
          description: string | null;
          coursework: string[];
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          institution: string;
          degree: string;
          field_of_study?: string | null;
          location?: string | null;
          start_date: string;
          end_date?: string | null;
          is_current?: boolean;
          grade_label?: string | null;
          description?: string | null;
          coursework?: string[];
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          institution?: string;
          degree?: string;
          field_of_study?: string | null;
          location?: string | null;
          start_date?: string;
          end_date?: string | null;
          is_current?: boolean;
          grade_label?: string | null;
          description?: string | null;
          coursework?: string[];
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      experience: {
        Row: {
          id: string;
          experience_type:
            | "internship"
            | "full_time"
            | "freelance"
            | "academic"
            | "club"
            | "volunteering";
          organization: string;
          role_title: string;
          location: string | null;
          start_date: string;
          end_date: string | null;
          is_current: boolean;
          description: string | null;
          highlights: string[];
          technologies: string[];
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          experience_type:
            | "internship"
            | "full_time"
            | "freelance"
            | "academic"
            | "club"
            | "volunteering";
          organization: string;
          role_title: string;
          location?: string | null;
          start_date: string;
          end_date?: string | null;
          is_current?: boolean;
          description?: string | null;
          highlights?: string[];
          technologies?: string[];
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          experience_type?:
            | "internship"
            | "full_time"
            | "freelance"
            | "academic"
            | "club"
            | "volunteering";
          organization?: string;
          role_title?: string;
          location?: string | null;
          start_date?: string;
          end_date?: string | null;
          is_current?: boolean;
          description?: string | null;
          highlights?: string[];
          technologies?: string[];
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      achievements: {
        Row: {
          id: string;
          title: string;
          issuer: string;
          category: "certification" | "award" | "competition" | "course";
          issued_date: string | null;
          description: string | null;
          credential_url: string | null;
          certificate_media_id: string | null;
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          issuer: string;
          category?: "certification" | "award" | "competition" | "course";
          issued_date?: string | null;
          description?: string | null;
          credential_url?: string | null;
          certificate_media_id?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          issuer?: string;
          category?: "certification" | "award" | "competition" | "course";
          issued_date?: string | null;
          description?: string | null;
          credential_url?: string | null;
          certificate_media_id?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      currently_exploring: {
        Row: {
          id: string;
          title: string;
          topic: string;
          description: string;
          progress_label: string | null;
          resource_url: string | null;
          icon_key: string | null;
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          topic?: string;
          description?: string;
          progress_label?: string | null;
          resource_url?: string | null;
          icon_key?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          topic?: string;
          description?: string;
          progress_label?: string | null;
          resource_url?: string | null;
          icon_key?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      social_links: {
        Row: {
          id: string;
          platform: string;
          label: string;
          url: string;
          icon_key: string | null;
          display_order: number;
          status: ContentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          platform: string;
          label: string;
          url: string;
          icon_key?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          platform?: string;
          label?: string;
          url?: string;
          icon_key?: string | null;
          display_order?: number;
          status?: ContentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      resume_assets: {
        Row: {
          id: string;
          title: string;
          version_label: string;
          media_asset_id: string;
          is_active: boolean;
          status: ContentStatus;
          download_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          version_label: string;
          media_asset_id: string;
          is_active?: boolean;
          status?: ContentStatus;
          download_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          version_label?: string;
          media_asset_id?: string;
          is_active?: boolean;
          status?: ContentStatus;
          download_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      blog_posts: {
        Row: {
          id: string;
          slug: string;
          title: string;
          excerpt: string;
          content_json: Json;
          content_html: string;
          cover_media_id: string | null;
          tags: string[];
          reading_time_minutes: number | null;
          status: ContentStatus;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          excerpt?: string;
          content_json?: Json;
          content_html?: string;
          cover_media_id?: string | null;
          tags?: string[];
          reading_time_minutes?: number | null;
          status?: ContentStatus;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          excerpt?: string;
          content_json?: Json;
          content_html?: string;
          cover_media_id?: string | null;
          tags?: string[];
          reading_time_minutes?: number | null;
          status?: ContentStatus;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: {
          id: string;
          sender_name: string;
          sender_email: string;
          subject: string;
          message: string;
          ip_hash: string | null;
          is_read: boolean;
          is_archived: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          sender_name: string;
          sender_email: string;
          subject?: string;
          message: string;
          ip_hash?: string | null;
          is_read?: boolean;
          is_archived?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          sender_name?: string;
          sender_email?: string;
          subject?: string;
          message?: string;
          ip_hash?: string | null;
          is_read?: boolean;
          is_archived?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      analytics_events: {
        Row: {
          id: string;
          event_type:
            | "page_view"
            | "project_view"
            | "blog_view"
            | "resume_download"
            | "outbound_click";
          path: string;
          entity_id: string | null;
          referrer: string | null;
          session_hash: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_type:
            | "page_view"
            | "project_view"
            | "blog_view"
            | "resume_download"
            | "outbound_click";
          path: string;
          entity_id?: string | null;
          referrer?: string | null;
          session_hash?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_type?:
            | "page_view"
            | "project_view"
            | "blog_view"
            | "resume_download"
            | "outbound_click";
          path?: string;
          entity_id?: string | null;
          referrer?: string | null;
          session_hash?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          summary: string;
          diff: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          summary: string;
          diff?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          summary?: string;
          diff?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      publish_profile: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      publish_site_config: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      publish_site_sections: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      publish_navigation_items: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      publish_theme: {
        Args: { p_slug: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type TableName = keyof Database["public"]["Tables"];
export type Tables<T extends TableName> = Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends TableName> = Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends TableName> = Database["public"]["Tables"][T]["Update"];
