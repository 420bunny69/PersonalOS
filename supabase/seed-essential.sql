-- PersonalOS Essential Seed Data (All Environments: Local, Staging, Production)
-- Idempotent required singleton rows for draft & published stages with neutral placeholder copy.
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
    'Your Name',
    'Your Headline',
    'Short introduction about your work and focus areas.',
    'Add your biography here from the Admin CMS.',
    NULL,
    'open',
    'Open to opportunities',
    '{}',
    '{}'
  ),
  (
    'published',
    'Your Name',
    'Your Headline',
    'Short introduction about your work and focus areas.',
    'Add your biography here from the Admin CMS.',
    NULL,
    'open',
    'Open to opportunities',
    '{}',
    '{}'
  )
ON CONFLICT (stage) DO NOTHING;

-- 3. Site settings (draft + published)
INSERT INTO public.site_settings (
  stage, site_title, site_description, active_theme_slug, footer_text, analytics_enabled, contact_enabled
)
VALUES
  (
    'draft',
    'Portfolio',
    'Personal portfolio and project showcase.',
    'default',
    'All rights reserved.',
    true,
    true
  ),
  (
    'published',
    'Portfolio',
    'Personal portfolio and project showcase.',
    'default',
    'All rights reserved.',
    true,
    true
  )
ON CONFLICT (stage) DO NOTHING;

-- 4. Site sections (draft + published)
INSERT INTO public.site_sections (section_key, stage, title, description, display_order, is_enabled, config)
VALUES
  ('hero', 'draft', 'Introduction', NULL, 1, true, '{"showAvatar":true,"showAvailability":true}'::jsonb),
  ('about', 'draft', 'About Me', NULL, 2, true, '{"showInterests":true,"showLearningGoals":true}'::jsonb),
  ('projects', 'draft', 'Projects', NULL, 3, true, '{"columns":3,"maxItems":6,"featuredOnly":false,"showCategoryFilter":true,"showViewAllLink":true}'::jsonb),
  ('skills', 'draft', 'Skills', NULL, 4, true, '{"layout":"grid"}'::jsonb),
  ('education', 'draft', 'Education', NULL, 5, true, '{}'::jsonb),
  ('experience', 'draft', 'Experience', NULL, 6, true, '{}'::jsonb),
  ('achievements', 'draft', 'Achievements', NULL, 7, true, '{}'::jsonb),
  ('currently_exploring', 'draft', 'Currently Exploring', NULL, 8, true, '{}'::jsonb),
  ('contact', 'draft', 'Contact', NULL, 9, true, '{"showSocialLinks":true}'::jsonb),
  ('hero', 'published', 'Introduction', NULL, 1, true, '{"showAvatar":true,"showAvailability":true}'::jsonb),
  ('about', 'published', 'About Me', NULL, 2, true, '{"showInterests":true,"showLearningGoals":true}'::jsonb),
  ('projects', 'published', 'Projects', NULL, 3, true, '{"columns":3,"maxItems":6,"featuredOnly":false,"showCategoryFilter":true,"showViewAllLink":true}'::jsonb),
  ('skills', 'published', 'Skills', NULL, 4, true, '{"layout":"grid"}'::jsonb),
  ('education', 'published', 'Education', NULL, 5, true, '{}'::jsonb),
  ('experience', 'published', 'Experience', NULL, 6, true, '{}'::jsonb),
  ('achievements', 'published', 'Achievements', NULL, 7, true, '{}'::jsonb),
  ('exploring', 'published', 'Currently Exploring', NULL, 8, true, '{}'::jsonb),
  ('contact', 'published', 'Contact', NULL, 9, true, '{"showSocialLinks":true}'::jsonb)
ON CONFLICT (section_key, stage) DO NOTHING;

-- 5. Navigation items (draft + published)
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
