-- Phase 2 Migration 4: Contact messages, analytics events, audit logs, and atomic publish RPCs

-- 1. contact_messages (zero anon RLS policies; public writes go via /api/contact using secret key)
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL,
  sender_email text NOT NULL,
  subject text NOT NULL DEFAULT '',
  message text NOT NULL,
  ip_hash text NULL,
  is_read boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_contact_messages_created ON public.contact_messages (created_at DESC);
CREATE INDEX idx_contact_messages_unread ON public.contact_messages (is_read, is_archived);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contact_messages_admin_select"
  ON public.contact_messages FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "contact_messages_admin_update"
  ON public.contact_messages FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "contact_messages_admin_delete"
  ON public.contact_messages FOR DELETE TO authenticated
  USING (public.is_admin());

-- 2. analytics_events (zero anon RLS policies; public writes go via /api/analytics using secret key)
CREATE TABLE public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL
    CHECK (event_type IN ('page_view', 'project_view', 'blog_view', 'resume_download', 'outbound_click')),
  path text NOT NULL,
  entity_id uuid NULL,
  referrer text NULL,
  session_hash text NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_analytics_events_type_created ON public.analytics_events (event_type, created_at DESC);
CREATE INDEX idx_analytics_events_entity ON public.analytics_events (entity_id);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "analytics_events_admin_select"
  ON public.analytics_events FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "analytics_events_admin_delete"
  ON public.analytics_events FOR DELETE TO authenticated
  USING (public.is_admin());

-- 3. admin_audit_logs (append-only for admins)
CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NULL,
  summary text NOT NULL,
  diff jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_created ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_audit_logs_admin_insert"
  ON public.admin_audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- 4. Atomic publish RPCs (all require public.is_admin())

CREATE OR REPLACE FUNCTION public.publish_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_draft public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_draft FROM public.profiles WHERE stage = 'draft';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft profile not found';
  END IF;

  INSERT INTO public.profiles (
    stage, full_name, headline, short_bio, about_markdown,
    location, email, availability_status, availability_text,
    avatar_media_id, interests, learning_goals
  )
  VALUES (
    'published', v_draft.full_name, v_draft.headline, v_draft.short_bio, v_draft.about_markdown,
    v_draft.location, v_draft.email, v_draft.availability_status, v_draft.availability_text,
    v_draft.avatar_media_id, v_draft.interests, v_draft.learning_goals
  )
  ON CONFLICT (stage) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    headline = EXCLUDED.headline,
    short_bio = EXCLUDED.short_bio,
    about_markdown = EXCLUDED.about_markdown,
    location = EXCLUDED.location,
    email = EXCLUDED.email,
    availability_status = EXCLUDED.availability_status,
    availability_text = EXCLUDED.availability_text,
    avatar_media_id = EXCLUDED.avatar_media_id,
    interests = EXCLUDED.interests,
    learning_goals = EXCLUDED.learning_goals,
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_site_config()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_draft public.site_settings%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_draft FROM public.site_settings WHERE stage = 'draft';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft site_settings not found';
  END IF;

  INSERT INTO public.site_settings (
    stage, site_title, site_description, favicon_media_id, og_image_media_id,
    active_theme_slug, footer_text, github_username, analytics_enabled,
    contact_enabled, seo_metadata
  )
  VALUES (
    'published', v_draft.site_title, v_draft.site_description, v_draft.favicon_media_id, v_draft.og_image_media_id,
    v_draft.active_theme_slug, v_draft.footer_text, v_draft.github_username, v_draft.analytics_enabled,
    v_draft.contact_enabled, v_draft.seo_metadata
  )
  ON CONFLICT (stage) DO UPDATE SET
    site_title = EXCLUDED.site_title,
    site_description = EXCLUDED.site_description,
    favicon_media_id = EXCLUDED.favicon_media_id,
    og_image_media_id = EXCLUDED.og_image_media_id,
    active_theme_slug = EXCLUDED.active_theme_slug,
    footer_text = EXCLUDED.footer_text,
    github_username = EXCLUDED.github_username,
    analytics_enabled = EXCLUDED.analytics_enabled,
    contact_enabled = EXCLUDED.contact_enabled,
    seo_metadata = EXCLUDED.seo_metadata,
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_site_sections()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.site_sections WHERE stage = 'published';

  INSERT INTO public.site_sections (
    section_key, stage, title, description, display_order, is_enabled, config
  )
  SELECT
    section_key, 'published', title, description, display_order, is_enabled, config
  FROM public.site_sections
  WHERE stage = 'draft';
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_navigation_items()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.navigation_items WHERE stage = 'published';

  INSERT INTO public.navigation_items (
    stage, location, label, href, is_external, display_order, is_enabled
  )
  SELECT
    'published', location, label, href, is_external, display_order, is_enabled
  FROM public.navigation_items
  WHERE stage = 'draft';
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_theme(p_slug text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_draft public.themes%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_draft FROM public.themes WHERE slug = p_slug AND stage = 'draft';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft theme % not found', p_slug;
  END IF;

  INSERT INTO public.themes (
    slug, stage, name, is_preset, default_mode,
    light_tokens, dark_tokens, typography, layout_tokens
  )
  VALUES (
    v_draft.slug, 'published', v_draft.name, v_draft.is_preset, v_draft.default_mode,
    v_draft.light_tokens, v_draft.dark_tokens, v_draft.typography, v_draft.layout_tokens
  )
  ON CONFLICT (slug, stage) DO UPDATE SET
    name = EXCLUDED.name,
    is_preset = EXCLUDED.is_preset,
    default_mode = EXCLUDED.default_mode,
    light_tokens = EXCLUDED.light_tokens,
    dark_tokens = EXCLUDED.dark_tokens,
    typography = EXCLUDED.typography,
    layout_tokens = EXCLUDED.layout_tokens,
    updated_at = now();
END;
$$;
