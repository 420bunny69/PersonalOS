-- PersonalOS Sample Seed Data (LOCAL DEVELOPMENT ONLY)
-- Do NOT run this file in staging or production.
-- Provides sample published/draft projects and skills for local UI & RLS testing.

-- 1. Sample projects (one published, one draft)
INSERT INTO public.projects (slug, title, summary, description, technologies, category, is_featured, display_order, status, published_at)
VALUES
  (
    'sample-portfolio-project',
    'Sample Portfolio Project',
    'Example published project for local development.',
    'Replace or delete this sample project in the Admin CMS.',
    ARRAY['Next.js', 'TypeScript', 'Supabase', 'PostgreSQL', 'Tailwind CSS'],
    'Full Stack',
    true,
    1,
    'published',
    now()
  ),
  (
    'sample-draft-project',
    'Sample Draft Project',
    'Internal draft project not visible to public visitors.',
    'Used locally to verify draft vs. published isolation.',
    ARRAY['Python', 'PyTorch'],
    'AI/ML',
    false,
    2,
    'draft',
    NULL
  )
ON CONFLICT (slug) DO NOTHING;

-- 2. Sample skill category + skill
INSERT INTO public.skill_categories (slug, name, description, display_order, status)
VALUES ('languages-frameworks', 'Languages & Frameworks', 'Core engineering stack', 1, 'published')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.skills (category_id, name, icon_key, display_order, status)
SELECT sc.id, 'TypeScript', 'code', 1, 'published'
FROM public.skill_categories sc
WHERE sc.slug = 'languages-frameworks'
  AND NOT EXISTS (
    SELECT 1 FROM public.skills s WHERE s.category_id = sc.id AND s.name = 'TypeScript'
  );
