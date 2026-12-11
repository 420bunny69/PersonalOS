-- Phase 2 Migration 5: Storage buckets & RLS policies
-- Disallows image/svg+xml to prevent stored XSS; enforces 5 MB max file size.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'portfolio-public',
    'portfolio-public',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'portfolio-private',
    'portfolio-private',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- portfolio-public: public read, admin-only write
CREATE POLICY "portfolio_public_anon_select"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'portfolio-public');

CREATE POLICY "portfolio_public_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'portfolio-public' AND public.is_admin());

CREATE POLICY "portfolio_public_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'portfolio-public' AND public.is_admin())
  WITH CHECK (bucket_id = 'portfolio-public' AND public.is_admin());

CREATE POLICY "portfolio_public_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'portfolio-public' AND public.is_admin());

-- portfolio-private: zero anon access; admin-only read/write (signed URLs for previews/resumes)
CREATE POLICY "portfolio_private_admin_select"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'portfolio-private' AND public.is_admin());

CREATE POLICY "portfolio_private_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'portfolio-private' AND public.is_admin());

CREATE POLICY "portfolio_private_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'portfolio-private' AND public.is_admin())
  WITH CHECK (bucket_id = 'portfolio-private' AND public.is_admin());

CREATE POLICY "portfolio_private_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'portfolio-private' AND public.is_admin());
