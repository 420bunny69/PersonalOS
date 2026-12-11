-- Phase 2 Migration 3: Content collection tables

-- 1. projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text NOT NULL,
  description text NOT NULL DEFAULT '',
  objectives text NULL,
  challenges text NULL,
  outcomes text NULL,
  features text[] NOT NULL DEFAULT '{}',
  technologies text[] NOT NULL DEFAULT '{}',
  category text NOT NULL DEFAULT 'Full Stack',
  github_url text NULL,
  live_url text NULL,
  cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_projects_status_order ON public.projects (status, is_featured, display_order);
CREATE INDEX idx_projects_category ON public.projects (category);

CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects_anon_select_published"
  ON public.projects FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "projects_admin_select_all"
  ON public.projects FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "projects_admin_insert"
  ON public.projects FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "projects_admin_update"
  ON public.projects FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "projects_admin_delete"
  ON public.projects FOR DELETE TO authenticated
  USING (public.is_admin());

-- 2. project_media
CREATE TABLE public.project_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  caption text NULL,
  alt_text text NULL,
  is_cover boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_media_project_asset_unique UNIQUE (project_id, media_asset_id)
);

CREATE INDEX idx_project_media_order ON public.project_media (project_id, display_order);

ALTER TABLE public.project_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "project_media_anon_select_published_parent"
  ON public.project_media FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_media.project_id
        AND p.status = 'published'
    )
  );

CREATE POLICY "project_media_admin_select_all"
  ON public.project_media FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "project_media_admin_insert"
  ON public.project_media FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "project_media_admin_update"
  ON public.project_media FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "project_media_admin_delete"
  ON public.project_media FOR DELETE TO authenticated
  USING (public.is_admin());

-- 3. skill_categories
CREATE TABLE public.skill_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NULL,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_skill_categories_status_order ON public.skill_categories (status, display_order);

CREATE TRIGGER set_skill_categories_updated_at
  BEFORE UPDATE ON public.skill_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.skill_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "skill_categories_anon_select_published"
  ON public.skill_categories FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "skill_categories_admin_select_all"
  ON public.skill_categories FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "skill_categories_admin_insert"
  ON public.skill_categories FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "skill_categories_admin_update"
  ON public.skill_categories FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "skill_categories_admin_delete"
  ON public.skill_categories FOR DELETE TO authenticated
  USING (public.is_admin());

-- 4. skills
CREATE TABLE public.skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.skill_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon_key text NULL,
  description text NULL,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_skills_category_order ON public.skills (category_id, status, display_order);

CREATE TRIGGER set_skills_updated_at
  BEFORE UPDATE ON public.skills FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "skills_anon_select_published"
  ON public.skills FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.skill_categories sc
      WHERE sc.id = skills.category_id
        AND sc.status = 'published'
    )
  );

CREATE POLICY "skills_admin_select_all"
  ON public.skills FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "skills_admin_insert"
  ON public.skills FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "skills_admin_update"
  ON public.skills FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "skills_admin_delete"
  ON public.skills FOR DELETE TO authenticated
  USING (public.is_admin());

-- 5. education
CREATE TABLE public.education (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution text NOT NULL,
  degree text NOT NULL,
  field_of_study text NULL,
  location text NULL,
  start_date date NOT NULL,
  end_date date NULL,
  is_current boolean NOT NULL DEFAULT false,
  grade_label text NULL,
  description text NULL,
  coursework text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_education_status_order ON public.education (status, display_order);

CREATE TRIGGER set_education_updated_at
  BEFORE UPDATE ON public.education FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;

CREATE POLICY "education_anon_select_published"
  ON public.education FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "education_admin_select_all"
  ON public.education FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "education_admin_insert"
  ON public.education FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "education_admin_update"
  ON public.education FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "education_admin_delete"
  ON public.education FOR DELETE TO authenticated
  USING (public.is_admin());

-- 6. experience
CREATE TABLE public.experience (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_type text NOT NULL
    CHECK (experience_type IN ('internship', 'full_time', 'freelance', 'academic', 'club', 'volunteering')),
  organization text NOT NULL,
  role_title text NOT NULL,
  location text NULL,
  start_date date NOT NULL,
  end_date date NULL,
  is_current boolean NOT NULL DEFAULT false,
  description text NULL,
  highlights text[] NOT NULL DEFAULT '{}',
  technologies text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_experience_status_order ON public.experience (status, display_order);

CREATE TRIGGER set_experience_updated_at
  BEFORE UPDATE ON public.experience FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.experience ENABLE ROW LEVEL SECURITY;

CREATE POLICY "experience_anon_select_published"
  ON public.experience FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "experience_admin_select_all"
  ON public.experience FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "experience_admin_insert"
  ON public.experience FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "experience_admin_update"
  ON public.experience FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "experience_admin_delete"
  ON public.experience FOR DELETE TO authenticated
  USING (public.is_admin());

-- 7. achievements
CREATE TABLE public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  issuer text NOT NULL,
  category text NOT NULL DEFAULT 'certification'
    CHECK (category IN ('certification', 'award', 'competition', 'course')),
  issued_date date NULL,
  description text NULL,
  credential_url text NULL,
  certificate_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_achievements_status_order ON public.achievements (status, display_order);

CREATE TRIGGER set_achievements_updated_at
  BEFORE UPDATE ON public.achievements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "achievements_anon_select_published"
  ON public.achievements FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "achievements_admin_select_all"
  ON public.achievements FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "achievements_admin_insert"
  ON public.achievements FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "achievements_admin_update"
  ON public.achievements FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "achievements_admin_delete"
  ON public.achievements FOR DELETE TO authenticated
  USING (public.is_admin());

-- 8. currently_exploring
CREATE TABLE public.currently_exploring (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  topic text NOT NULL DEFAULT 'Technology',
  description text NOT NULL DEFAULT '',
  progress_label text NULL,
  resource_url text NULL,
  icon_key text NULL,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_currently_exploring_status_order ON public.currently_exploring (status, display_order);

CREATE TRIGGER set_currently_exploring_updated_at
  BEFORE UPDATE ON public.currently_exploring FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.currently_exploring ENABLE ROW LEVEL SECURITY;

CREATE POLICY "currently_exploring_anon_select_published"
  ON public.currently_exploring FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "currently_exploring_admin_select_all"
  ON public.currently_exploring FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "currently_exploring_admin_insert"
  ON public.currently_exploring FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "currently_exploring_admin_update"
  ON public.currently_exploring FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "currently_exploring_admin_delete"
  ON public.currently_exploring FOR DELETE TO authenticated
  USING (public.is_admin());

-- 9. social_links
CREATE TABLE public.social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL,
  label text NOT NULL,
  url text NOT NULL,
  icon_key text NULL,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_social_links_status_order ON public.social_links (status, display_order);

CREATE TRIGGER set_social_links_updated_at
  BEFORE UPDATE ON public.social_links FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "social_links_anon_select_published"
  ON public.social_links FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "social_links_admin_select_all"
  ON public.social_links FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "social_links_admin_insert"
  ON public.social_links FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "social_links_admin_update"
  ON public.social_links FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "social_links_admin_delete"
  ON public.social_links FOR DELETE TO authenticated
  USING (public.is_admin());

-- 10. resume_assets
CREATE TABLE public.resume_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  version_label text NOT NULL,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  download_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_resume_assets_active ON public.resume_assets (status, is_active);

CREATE TRIGGER set_resume_assets_updated_at
  BEFORE UPDATE ON public.resume_assets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.resume_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "resume_assets_anon_select_published_active"
  ON public.resume_assets FOR SELECT TO anon, authenticated
  USING (status = 'published' AND is_active = true);

CREATE POLICY "resume_assets_admin_select_all"
  ON public.resume_assets FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "resume_assets_admin_insert"
  ON public.resume_assets FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "resume_assets_admin_update"
  ON public.resume_assets FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "resume_assets_admin_delete"
  ON public.resume_assets FOR DELETE TO authenticated
  USING (public.is_admin());

-- 11. blog_posts
CREATE TABLE public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  excerpt text NOT NULL DEFAULT '',
  content_json jsonb NOT NULL DEFAULT '{}',
  content_html text NOT NULL DEFAULT '',
  cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL,
  tags text[] NOT NULL DEFAULT '{}',
  reading_time_minutes integer NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_blog_posts_status_pub ON public.blog_posts (status, published_at DESC);

CREATE TRIGGER set_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "blog_posts_anon_select_published"
  ON public.blog_posts FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "blog_posts_admin_select_all"
  ON public.blog_posts FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "blog_posts_admin_insert"
  ON public.blog_posts FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "blog_posts_admin_update"
  ON public.blog_posts FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "blog_posts_admin_delete"
  ON public.blog_posts FOR DELETE TO authenticated
  USING (public.is_admin());
