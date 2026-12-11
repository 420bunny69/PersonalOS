-- PersonalOS Phase 2 Seed Data
-- Idempotent seed for draft & published singletons, default theme, sections, navigation, and sample content.
--
-- Admin bootstrap (run in Supabase SQL Editor after creating the owner user in Auth):
--   INSERT INTO public.admins (user_id, email, role)
--   SELECT id, email, 'owner' FROM auth.users WHERE email = 'owner@example.com'
--   ON CONFLICT (user_id) DO NOTHING;

-- 1. Default theme preset (draft + published)
INSERT INTO public.themes (slug, stage, name, is_preset, default_mode, light_tokens, dark_tokens, typography, layout_tokens)
VALUES
  (
    'default',
    'draft',
    'Minimal Slate',
    true,
    'system',
    '{"background":"#ffffff","foreground":"#09090b","primary":"#18181b","muted":"#f4f4f5","border":"#e4e4e7"}'::jsonb,
    '{"background":"#09090b","foreground":"#fafafa","primary":"#fafafa","muted":"#27272a","border":"#27272a"}'::jsonb,
    '{"sans":"Geist","mono":"Geist Mono","scale":"default"}'::jsonb,
    '{"radius":"0.75rem","maxWidth":"72rem","cardStyle":"bordered"}'::jsonb
  ),
  (
    'default',
    'published',
    'Minimal Slate',
    true,
    'system',
    '{"background":"#ffffff","foreground":"#09090b","primary":"#18181b","muted":"#f4f4f5","border":"#e4e4e7"}'::jsonb,
    '{"background":"#09090b","foreground":"#fafafa","primary":"#fafafa","muted":"#27272a","border":"#27272a"}'::jsonb,
    '{"sans":"Geist","mono":"Geist Mono","scale":"default"}'::jsonb,
    '{"radius":"0.75rem","maxWidth":"72rem","cardStyle":"bordered"}'::jsonb
  )
ON CONFLICT (slug, stage) DO NOTHING;

-- 2. Profiles (draft + published)
INSERT INTO public.profiles (
  stage, full_name, headline, short_bio, about_markdown,
  location, availability_status, availability_text, interests, learning_goals
)
VALUES
  (
    'draft',
    'PersonalOS Owner',
    'Software Engineer & AI/ML Builder',
    'Building full-stack web applications, developer tools, and applied machine learning systems.',
    'Welcome to my portfolio. Edit this profile from the Admin CMS.',
    'Remote',
    'open',
    'Open to internships & collaborations',
    ARRAY['Distributed Systems', 'Applied AI', 'Developer Experience'],
    ARRAY['Systems Programming', 'Production ML Evaluation']
  ),
  (
    'published',
    'PersonalOS Owner',
    'Software Engineer & AI/ML Builder',
    'Building full-stack web applications, developer tools, and applied machine learning systems.',
    'Welcome to my portfolio. Edit this profile from the Admin CMS.',
    'Remote',
    'open',
    'Open to internships & collaborations',
    ARRAY['Distributed Systems', 'Applied AI', 'Developer Experience'],
    ARRAY['Systems Programming', 'Production ML Evaluation']
  )
ON CONFLICT (stage) DO NOTHING;

-- 3. Site settings (draft + published)
INSERT INTO public.site_settings (
  stage, site_title, site_description, active_theme_slug, footer_text, analytics_enabled, contact_enabled
)
VALUES
  (
    'draft',
    'PersonalOS',
    'Modular personal portfolio and engineering showcase.',
    'default',
    'Built with PersonalOS.',
    true,
    true
  ),
  (
    'published',
    'PersonalOS',
    'Modular personal portfolio and engineering showcase.',
    'default',
    'Built with PersonalOS.',
    true,
    true
  )
ON CONFLICT (stage) DO NOTHING;

-- 4. Site sections (draft + published)
INSERT INTO public.site_sections (section_key, stage, title, description, display_order, is_enabled, config)
VALUES
  ('hero', 'draft', 'Introduction', NULL, 1, true, '{"showAvatar":true,"showAvailability":true}'::jsonb),
  ('about', 'draft', 'About Me', 'Background, interests, and current learning goals.', 2, true, '{"showInterests":true,"showLearningGoals":true}'::jsonb),
  ('projects', 'draft', 'Featured Projects', 'Selected engineering and AI/ML builds.', 3, true, '{"columns":3,"maxItems":6,"featuredOnly":false,"showCategoryFilter":true,"showViewAllLink":true}'::jsonb),
  ('skills', 'draft', 'Technical Skills', 'Languages, frameworks, and tools I work with.', 4, true, '{"layout":"grid"}'::jsonb),
  ('education', 'draft', 'Education', 'Academic background and coursework.', 5, true, '{}'::jsonb),
  ('experience', 'draft', 'Experience & Activities', 'Internships, research, clubs, and volunteering.', 6, true, '{}'::jsonb),
  ('achievements', 'draft', 'Achievements & Certifications', 'Awards, competitions, and verified credentials.', 7, true, '{}'::jsonb),
  ('exploring', 'draft', 'Currently Exploring', 'Technologies and ideas I am actively learning.', 8, true, '{}'::jsonb),
  ('contact', 'draft', 'Get in Touch', 'Send a message or connect via social links.', 9, true, '{"showSocialLinks":true}'::jsonb),
  ('hero', 'published', 'Introduction', NULL, 1, true, '{"showAvatar":true,"showAvailability":true}'::jsonb),
  ('about', 'published', 'About Me', 'Background, interests, and current learning goals.', 2, true, '{"showInterests":true,"showLearningGoals":true}'::jsonb),
  ('projects', 'published', 'Featured Projects', 'Selected engineering and AI/ML builds.', 3, true, '{"columns":3,"maxItems":6,"featuredOnly":false,"showCategoryFilter":true,"showViewAllLink":true}'::jsonb),
  ('skills', 'published', 'Technical Skills', 'Languages, frameworks, and tools I work with.', 4, true, '{"layout":"grid"}'::jsonb),
  ('education', 'published', 'Education', 'Academic background and coursework.', 5, true, '{}'::jsonb),
  ('experience', 'published', 'Experience & Activities', 'Internships, research, clubs, and volunteering.', 6, true, '{}'::jsonb),
  ('achievements', 'published', 'Achievements & Certifications', 'Awards, competitions, and verified credentials.', 7, true, '{}'::jsonb),
  ('exploring', 'published', 'Currently Exploring', 'Technologies and ideas I am actively learning.', 8, true, '{}'::jsonb),
  ('contact', 'published', 'Get in Touch', 'Send a message or connect via social links.', 9, true, '{"showSocialLinks":true}'::jsonb)
ON CONFLICT (section_key, stage) DO NOTHING;

-- 5. Navigation items (idempotent via NOT EXISTS)
INSERT INTO public.navigation_items (stage, location, label, href, is_external, display_order, is_enabled)
SELECT v.stage, v.location, v.label, v.href, v.is_external, v.display_order, v.is_enabled
FROM (
  VALUES
    ('draft', 'header', 'About', '#about', false, 1, true),
    ('draft', 'header', 'Projects', '#projects', false, 2, true),
    ('draft', 'header', 'Skills', '#skills', false, 3, true),
    ('draft', 'header', 'Experience', '#experience', false, 4, true),
    ('draft', 'header', 'Contact', '#contact', false, 5, true),
    ('published', 'header', 'About', '#about', false, 1, true),
    ('published', 'header', 'Projects', '#projects', false, 2, true),
    ('published', 'header', 'Skills', '#skills', false, 3, true),
    ('published', 'header', 'Experience', '#experience', false, 4, true),
    ('published', 'header', 'Contact', '#contact', false, 5, true)
) AS v(stage, location, label, href, is_external, display_order, is_enabled)
WHERE NOT EXISTS (
  SELECT 1 FROM public.navigation_items n
  WHERE n.stage = v.stage AND n.location = v.location AND n.href = v.href
);

-- 6. Sample projects (one published, one draft to verify RLS isolation)
INSERT INTO public.projects (slug, title, summary, description, technologies, category, is_featured, display_order, status, published_at)
VALUES
  (
    'personalos-portfolio',
    'PersonalOS Modular Portfolio',
    'Database-driven portfolio with a private Admin CMS and atomic draft/published isolation.',
    'Built with Next.js App Router, Supabase PostgreSQL with RLS, and Tailwind CSS.',
    ARRAY['Next.js', 'TypeScript', 'Supabase', 'PostgreSQL', 'Tailwind CSS'],
    'Full Stack',
    true,
    1,
    'published',
    now()
  ),
  (
    'upcoming-ml-sandbox',
    'Upcoming ML Evaluation Sandbox',
    'Internal draft project not yet ready for public visitors.',
    'Draft notes for an upcoming evaluation harness.',
    ARRAY['Python', 'PyTorch'],
    'AI/ML',
    false,
    2,
    'draft',
    NULL
  )
ON CONFLICT (slug) DO NOTHING;

-- 7. Sample skill category + skill
INSERT INTO public.skill_categories (slug, name, description, display_order, status)
VALUES ('languages-frameworks', 'Languages & Frameworks', 'Core software engineering stack', 1, 'published')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.skills (category_id, name, icon_key, display_order, status)
SELECT sc.id, 'TypeScript', 'code', 1, 'published'
FROM public.skill_categories sc
WHERE sc.slug = 'languages-frameworks'
  AND NOT EXISTS (
    SELECT 1 FROM public.skills s WHERE s.category_id = sc.id AND s.name = 'TypeScript'
  );
