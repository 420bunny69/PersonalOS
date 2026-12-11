-- Phase 2 Migration 1: Shared helper functions, admins, and media_assets

-- 1. Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Admins table (authorizes which Supabase Auth users have admin access)
CREATE TABLE public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- 3. Shared admin check helper (SECURITY DEFINER so RLS on admins never recurses)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE user_id = auth.uid()
  );
$$;

-- RLS policies for public.admins
-- anon: no access; admin: SELECT own row only; no INSERT/UPDATE/DELETE via RLS
CREATE POLICY "admins_select_own"
  ON public.admins
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND public.is_admin());

-- 4. Media assets metadata table
CREATE TABLE public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_bucket text NOT NULL DEFAULT 'portfolio-private'
    CHECK (storage_bucket IN ('portfolio-public', 'portfolio-private')),
  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  width integer NULL,
  height integer NULL,
  alt_text text NULL,
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('profile', 'project', 'certificate', 'blog', 'resume', 'general')),
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_bucket_path_unique UNIQUE (storage_bucket, storage_path)
);

CREATE INDEX idx_media_assets_category ON public.media_assets (category);

CREATE TRIGGER set_media_assets_updated_at
  BEFORE UPDATE ON public.media_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

-- RLS policies for public.media_assets
CREATE POLICY "media_assets_anon_select_public"
  ON public.media_assets
  FOR SELECT
  TO anon, authenticated
  USING (is_public = true AND storage_bucket = 'portfolio-public');

CREATE POLICY "media_assets_admin_select_all"
  ON public.media_assets
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "media_assets_admin_insert"
  ON public.media_assets
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "media_assets_admin_update"
  ON public.media_assets
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "media_assets_admin_delete"
  ON public.media_assets
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
