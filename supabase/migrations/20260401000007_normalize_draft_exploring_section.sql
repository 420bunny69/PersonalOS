DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.site_sections AS legacy
    JOIN public.site_sections AS current
      ON current.stage = legacy.stage
     AND current.section_key = 'currently_exploring'
    WHERE legacy.stage = 'draft'
      AND legacy.section_key = 'exploring'
  ) THEN
    RAISE EXCEPTION
      'Cannot normalize draft section key: both exploring and currently_exploring exist.';
  END IF;

  UPDATE public.site_sections
  SET section_key = 'currently_exploring'
  WHERE stage = 'draft'
    AND section_key = 'exploring';
END;
$$;
