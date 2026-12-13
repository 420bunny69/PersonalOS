CREATE UNIQUE INDEX idx_resume_assets_single_active
  ON public.resume_assets (is_active)
  WHERE is_active = true;

CREATE OR REPLACE FUNCTION public.set_active_resume(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required.'
      USING ERRCODE = '42501';
  END IF;

  LOCK TABLE public.resume_assets IN SHARE ROW EXCLUSIVE MODE;

  PERFORM 1
  FROM public.resume_assets
  WHERE id = p_id AND status = 'published'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A published resume with that identifier was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.resume_assets
  SET is_active = false
  WHERE is_active = true;

  UPDATE public.resume_assets
  SET is_active = true
  WHERE id = p_id AND status = 'published';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The resume could not be activated.'
      USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_active_resume(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_active_resume(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_active_resume(uuid) TO authenticated;
