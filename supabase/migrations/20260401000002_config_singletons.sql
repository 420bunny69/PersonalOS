-- Phase 2 Migration 2: Configuration & layout singleton tables (draft/published stages)

-- 1. profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage text NOT NULL UNIQUE CHECK (stage IN ('draft', 'published')),
  full_name text NOT NULL,
  headline text NOT NULL,
  short_bio text NOT NULL,
  about_markdown text NOT NULL DEFAULT '',
  location text NULL,
  email text NULL,
  availability_status text NOT NULL DEFAULT 'open'
    CHECK (availability_status IN ('open', 'limited', 'unavailable', 'hidden')),
  availability_text text NULL,
  avatar_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  interests text[] NOT NULL DEFAULT '{}',
  learning_goals text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_anon_select_published"
  ON public.profiles FOR SELECT TO anon, authenticated
  USING (stage = 'published');

CREATE POLICY "profiles_admin_select_all"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "profiles_admin_insert"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "profiles_admin_delete"
  ON public.profiles FOR DELETE TO authenticated
  USING (public.is_admin());

-- 2. themes
CREATE TABLE public.themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  stage text NOT NULL CHECK (stage IN ('draft', 'published')),
  name text NOT NULL,
  is_preset boolean NOT NULL DEFAULT false,
  default_mode text NOT NULL DEFAULT 'system'
    CHECK (default_mode IN ('light', 'dark', 'system')),
  light_tokens jsonb NOT NULL DEFAULT '{}',
  dark_tokens jsonb NOT NULL DEFAULT '{}',
  typography jsonb NOT NULL DEFAULT '{}',
  layout_tokens jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT themes_slug_stage_unique UNIQUE (slug, stage)
);

CREATE TRIGGER set_themes_updated_at
  BEFORE UPDATE ON public.themes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "themes_anon_select_published"
  ON public.themes FOR SELECT TO anon, authenticated
  USING (stage = 'published');

CREATE POLICY "themes_admin_select_all"
  ON public.themes FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "themes_admin_insert"
  ON public.themes FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "themes_admin_update"
  ON public.themes FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "themes_admin_delete"
  ON public.themes FOR DELETE TO authenticated
  USING (public.is_admin());

-- 3. site_settings
CREATE TABLE public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage text NOT NULL UNIQUE CHECK (stage IN ('draft', 'published')),
  site_title text NOT NULL,
  site_description text NOT NULL DEFAULT '',
  favicon_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  og_image_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  active_theme_slug text NOT NULL DEFAULT 'default',
  footer_text text NULL,
  github_username text NULL,
  analytics_enabled boolean NOT NULL DEFAULT true,
  contact_enabled boolean NOT NULL DEFAULT true,
  seo_metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "site_settings_anon_select_published"
  ON public.site_settings FOR SELECT TO anon, authenticated
  USING (stage = 'published');

CREATE POLICY "site_settings_admin_select_all"
  ON public.site_settings FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "site_settings_admin_insert"
  ON public.site_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "site_settings_admin_update"
  ON public.site_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "site_settings_admin_delete"
  ON public.site_settings FOR DELETE TO authenticated
  USING (public.is_admin());

-- 4. site_sections
CREATE TABLE public.site_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL,
  stage text NOT NULL CHECK (stage IN ('draft', 'published')),
  title text NOT NULL,
  description text NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_enabled boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_sections_key_stage_unique UNIQUE (section_key, stage)
);

CREATE INDEX idx_site_sections_stage_order
  ON public.site_sections (stage, display_order);

CREATE TRIGGER set_site_sections_updated_at
  BEFORE UPDATE ON public.site_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "site_sections_anon_select_published_enabled"
  ON public.site_sections FOR SELECT TO anon, authenticated
  USING (stage = 'published' AND is_enabled = true);

CREATE POLICY "site_sections_admin_select_all"
  ON public.site_sections FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "site_sections_admin_insert"
  ON public.site_sections FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "site_sections_admin_update"
  ON public.site_sections FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "site_sections_admin_delete"
  ON public.site_sections FOR DELETE TO authenticated
  USING (public.is_admin());

-- 5. navigation_items
CREATE TABLE public.navigation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage text NOT NULL CHECK (stage IN ('draft', 'published')),
  location text NOT NULL DEFAULT 'header' CHECK (location IN ('header', 'footer')),
  label text NOT NULL,
  href text NOT NULL,
  is_external boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_navigation_stage_loc_order
  ON public.navigation_items (stage, location, display_order);

CREATE TRIGGER set_navigation_items_updated_at
  BEFORE UPDATE ON public.navigation_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.navigation_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "navigation_items_anon_select_published_enabled"
  ON public.navigation_items FOR SELECT TO anon, authenticated
  USING (stage = 'published' AND is_enabled = true);

CREATE POLICY "navigation_items_admin_select_all"
  ON public.navigation_items FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "navigation_items_admin_insert"
  ON public.navigation_items FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "navigation_items_admin_update"
  ON public.navigation_items FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "navigation_items_admin_delete"
  ON public.navigation_items FOR DELETE TO authenticated
  USING (public.is_admin());
