# PersonalOS Database Schema & RLS Matrix

All tables live in the `public` schema in Supabase PostgreSQL. Every table enables Row Level Security (`RLS`) in the same migration that creates it.

---

## 1. Shared Conventions & Helper Functions

### Status & Stage Semantics
- **Content tables** use `status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived'))`.
- **Configuration / singleton tables** (`profiles`, `site_settings`, `site_sections`, `themes`, `navigation_items`) use `stage text NOT NULL DEFAULT 'draft' CHECK (stage IN ('draft', 'published'))` so draft edits never leak to the public site.

### Shared SQL Helpers
- `public.set_updated_at()` trigger function updates `updated_at = now()` on `BEFORE UPDATE`.
- `public.is_admin()` (`SECURITY DEFINER`, `STABLE`, `search_path = public`) returns `true` iff `auth.uid()` exists in `public.admins`.

---

## 2. Tables, Columns, Relationships & Indexes

### 2.1 `admins`
Authorizes which Supabase Auth users have administrative access.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `user_id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Supabase Auth user |
| `email` | `text` | `NOT NULL UNIQUE` | Owner email for audit readability |
| `role` | `text` | `NOT NULL DEFAULT 'owner' CHECK (role IN ('owner'))` | Single-owner model |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 2.2 `media_assets`
Metadata for files stored in Supabase Storage.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `storage_bucket` | `text` | `NOT NULL DEFAULT 'portfolio-private' CHECK (storage_bucket IN ('portfolio-public','portfolio-private'))` | Public vs. private bucket |
| `storage_path` | `text` | `NOT NULL` | Path inside bucket |
| `file_name` | `text` | `NOT NULL` | Original filename |
| `mime_type` | `text` | `NOT NULL` | Validated MIME type (no `image/svg+xml`) |
| `size_bytes` | `bigint` | `NOT NULL CHECK (size_bytes > 0)` | File size |
| `width` | `integer` | `NULL` | Image width (px) |
| `height` | `integer` | `NULL` | Image height (px) |
| `alt_text` | `text` | `NULL` | Accessibility description |
| `category` | `text` | `NOT NULL DEFAULT 'general' CHECK (category IN ('profile','project','certificate','blog','resume','general'))` | Asset grouping |
| `is_public` | `boolean` | `NOT NULL DEFAULT false` | True only for published public-bucket media |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `UNIQUE (storage_bucket, storage_path)`, `INDEX idx_media_assets_category (category)`.

### 2.3 `profiles`
Owner identity and biography (draft & published stages).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `stage` | `text` | `NOT NULL UNIQUE CHECK (stage IN ('draft', 'published'))` | One row per stage |
| `full_name` | `text` | `NOT NULL` | |
| `headline` | `text` | `NOT NULL` | |
| `short_bio` | `text` | `NOT NULL` | Hero introduction |
| `about_markdown` | `text` | `NOT NULL DEFAULT ''` | About Me body |
| `location` | `text` | `NULL` | |
| `email` | `text` | `NULL` | Public contact email |
| `availability_status` | `text` | `NOT NULL DEFAULT 'open' CHECK (availability_status IN ('open','limited','unavailable','hidden'))` | Internship / collab badge |
| `availability_text` | `text` | `NULL` | Custom badge label |
| `avatar_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | Profile picture |
| `interests` | `text[]` | `NOT NULL DEFAULT '{}'` | Personal interests |
| `learning_goals` | `text[]` | `NOT NULL DEFAULT '{}'` | Current learning goals |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 2.4 `themes`
Visual theme presets and custom token sets (draft & published stages).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `slug` | `text` | `NOT NULL` | e.g. `'default'`, `'midnight'` |
| `stage` | `text` | `NOT NULL CHECK (stage IN ('draft', 'published'))` | |
| `name` | `text` | `NOT NULL` | Display name |
| `is_preset` | `boolean` | `NOT NULL DEFAULT false` | Built-in vs custom |
| `default_mode` | `text` | `NOT NULL DEFAULT 'system' CHECK (default_mode IN ('light','dark','system'))` | |
| `light_tokens` | `jsonb` | `NOT NULL DEFAULT '{}'` | CSS variables for light mode |
| `dark_tokens` | `jsonb` | `NOT NULL DEFAULT '{}'` | CSS variables for dark mode |
| `typography` | `jsonb` | `NOT NULL DEFAULT '{}'` | Font families & scale |
| `layout_tokens` | `jsonb` | `NOT NULL DEFAULT '{}'` | Radius, spacing, card style |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `UNIQUE (slug, stage)`.

### 2.5 `site_settings`
Global website configuration (draft & published stages).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `stage` | `text` | `NOT NULL UNIQUE CHECK (stage IN ('draft', 'published'))` | One row per stage |
| `site_title` | `text` | `NOT NULL` | |
| `site_description` | `text` | `NOT NULL DEFAULT ''` | Meta description |
| `favicon_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | |
| `og_image_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | Social share image |
| `active_theme_slug` | `text` | `NOT NULL DEFAULT 'default'` | Matches `themes.slug` |
| `footer_text` | `text` | `NULL` | |
| `github_username` | `text` | `NULL` | For Phase 7 GitHub API |
| `analytics_enabled` | `boolean` | `NOT NULL DEFAULT true` | |
| `contact_enabled` | `boolean` | `NOT NULL DEFAULT true` | |
| `seo_metadata` | `jsonb` | `NOT NULL DEFAULT '{}'` | Keywords, canonical, etc. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 2.6 `site_sections`
Section visibility, ordering, and registry config (draft & published stages).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `section_key` | `text` | `NOT NULL` | Matches `sectionRegistry` key |
| `stage` | `text` | `NOT NULL CHECK (stage IN ('draft', 'published'))` | |
| `title` | `text` | `NOT NULL` | Section heading |
| `description` | `text` | `NULL` | Section subheading |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | Sort order |
| `is_enabled` | `boolean` | `NOT NULL DEFAULT true` | Visibility toggle |
| `config` | `jsonb` | `NOT NULL DEFAULT '{}'` | Validated by section Zod schema |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `UNIQUE (section_key, stage)`, `INDEX idx_site_sections_stage_order (stage, display_order)`.

### 2.7 `navigation_items`
Header and footer navigation links (draft & published stages).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `stage` | `text` | `NOT NULL CHECK (stage IN ('draft', 'published'))` | |
| `location` | `text` | `NOT NULL DEFAULT 'header' CHECK (location IN ('header','footer'))` | |
| `label` | `text` | `NOT NULL` | Link text |
| `href` | `text` | `NOT NULL` | Anchor or route |
| `is_external` | `boolean` | `NOT NULL DEFAULT false` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `is_enabled` | `boolean` | `NOT NULL DEFAULT true` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_navigation_stage_loc_order (stage, location, display_order)`.

### 2.8 `projects`
Portfolio projects and case studies.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `slug` | `text` | `NOT NULL UNIQUE` | URL slug `/projects/[slug]` |
| `title` | `text` | `NOT NULL` | |
| `summary` | `text` | `NOT NULL` | Card excerpt |
| `description` | `text` | `NOT NULL DEFAULT ''` | Full details |
| `objectives` | `text` | `NULL` | Detail page section |
| `challenges` | `text` | `NULL` | Detail page section |
| `outcomes` | `text` | `NULL` | Detail page section |
| `features` | `text[]` | `NOT NULL DEFAULT '{}'` | Bullet list |
| `technologies` | `text[]` | `NOT NULL DEFAULT '{}'` | Tech tags |
| `category` | `text` | `NOT NULL DEFAULT 'Full Stack'` | Filter category |
| `github_url` | `text` | `NULL` | |
| `live_url` | `text` | `NULL` | |
| `cover_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | Primary thumbnail |
| `is_featured` | `boolean` | `NOT NULL DEFAULT false` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `published_at` | `timestamptz` | `NULL` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_projects_status_order (status, is_featured, display_order)`, `INDEX idx_projects_category (category)`.

### 2.9 `project_media`
Ordered gallery media attached to a project.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `project_id` | `uuid` | `NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE` | |
| `media_asset_id` | `uuid` | `NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE` | |
| `caption` | `text` | `NULL` | |
| `alt_text` | `text` | `NULL` | Overrides `media_assets.alt_text` |
| `is_cover` | `boolean` | `NOT NULL DEFAULT false` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `UNIQUE (project_id, media_asset_id)`, `INDEX idx_project_media_order (project_id, display_order)`.

### 2.10 `skill_categories`
Categories for organizing technical skills.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `slug` | `text` | `NOT NULL UNIQUE` | |
| `name` | `text` | `NOT NULL` | |
| `description` | `text` | `NULL` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_skill_categories_status_order (status, display_order)`.

### 2.11 `skills`
Individual technical skills belonging to a category.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `category_id` | `uuid` | `NOT NULL REFERENCES public.skill_categories(id) ON DELETE CASCADE` | |
| `name` | `text` | `NOT NULL` | |
| `icon_key` | `text` | `NULL` | Icon identifier or URL |
| `description` | `text` | `NULL` | Optional tooltip/note |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_skills_category_order (category_id, status, display_order)`.

### 2.12 `education`
Academic qualifications and coursework.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `institution` | `text` | `NOT NULL` | |
| `degree` | `text` | `NOT NULL` | |
| `field_of_study` | `text` | `NULL` | |
| `location` | `text` | `NULL` | |
| `start_date` | `date` | `NOT NULL` | |
| `end_date` | `date` | `NULL` | Null if current |
| `is_current` | `boolean` | `NOT NULL DEFAULT false` | |
| `grade_label` | `text` | `NULL` | e.g. GPA / percentage |
| `description` | `text` | `NULL` | |
| `coursework` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_education_status_order (status, display_order)`.

### 2.13 `experience`
Professional, internship, academic, club, and volunteering records.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `experience_type` | `text` | `NOT NULL CHECK (experience_type IN ('internship','full_time','freelance','academic','club','volunteering'))` | Transparency distinction |
| `organization` | `text` | `NOT NULL` | |
| `role_title` | `text` | `NOT NULL` | |
| `location` | `text` | `NULL` | |
| `start_date` | `date` | `NOT NULL` | |
| `end_date` | `date` | `NULL` | |
| `is_current` | `boolean` | `NOT NULL DEFAULT false` | |
| `description` | `text` | `NULL` | |
| `highlights` | `text[]` | `NOT NULL DEFAULT '{}'` | Bullet points |
| `technologies` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_experience_status_order (status, display_order)`.

### 2.14 `achievements`
Certifications, awards, competitions, and completed courses.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `title` | `text` | `NOT NULL` | |
| `issuer` | `text` | `NOT NULL` | |
| `category` | `text` | `NOT NULL DEFAULT 'certification' CHECK (category IN ('certification','award','competition','course'))` | |
| `issued_date` | `date` | `NULL` | |
| `description` | `text` | `NULL` | |
| `credential_url` | `text` | `NULL` | External verification link |
| `certificate_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | Certificate image |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_achievements_status_order (status, display_order)`.

### 2.15 `currently_exploring`
Snapshot of technologies, topics, and experiments currently being learned.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `title` | `text` | `NOT NULL` | |
| `topic` | `text` | `NOT NULL DEFAULT 'Technology'` | Category / focus area |
| `description` | `text` | `NOT NULL DEFAULT ''` | |
| `progress_label` | `text` | `NULL` | e.g. `'Experimenting'`, `'Building'` |
| `resource_url` | `text` | `NULL` | Optional repo or doc link |
| `icon_key` | `text` | `NULL` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_currently_exploring_status_order (status, display_order)`.

### 2.16 `social_links`
External profile links (GitHub, LinkedIn, X, etc.).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `platform` | `text` | `NOT NULL` | e.g. `'github'`, `'linkedin'` |
| `label` | `text` | `NOT NULL` | Display label |
| `url` | `text` | `NOT NULL` | |
| `icon_key` | `text` | `NULL` | |
| `display_order` | `integer` | `NOT NULL DEFAULT 0` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_social_links_status_order (status, display_order)`.

### 2.17 `resume_assets`
Resume versions and active downloadable resume.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `title` | `text` | `NOT NULL` | |
| `version_label` | `text` | `NOT NULL` | e.g. `'v2026.1'` |
| `media_asset_id` | `uuid` | `NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT` | PDF file in Storage |
| `is_active` | `boolean` | `NOT NULL DEFAULT false` | Current public resume |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `download_count` | `integer` | `NOT NULL DEFAULT 0` | Public download events are recorded through `analytics_events`; anon clients never update this field. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_resume_assets_active (status, is_active)`; partial unique index `idx_resume_assets_single_active (is_active) WHERE is_active = true` (Phase 4 migration).
- **Activation:** `public.set_active_resume(p_id)` checks `public.is_admin()`, serializes activation, and deactivates/activates rows in one transaction. It is executable by authenticated users but rejects callers that are not admins. The partial unique index is a database backstop; migration application fails if pre-existing data has multiple active rows, which must be resolved first.

### 2.18 `blog_posts`
Technical articles and learning journal entries (UI in Phase 7; table created in Phase 2).

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `slug` | `text` | `NOT NULL UNIQUE` | |
| `title` | `text` | `NOT NULL` | |
| `excerpt` | `text` | `NOT NULL DEFAULT ''` | |
| `content_json` | `jsonb` | `NOT NULL DEFAULT '{}'` | Tiptap JSON |
| `content_html` | `text` | `NOT NULL DEFAULT ''` | Sanitized HTML |
| `cover_media_id` | `uuid` | `NULL REFERENCES public.media_assets(id) ON DELETE SET NULL` | |
| `tags` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `reading_time_minutes` | `integer` | `NULL` | |
| `status` | `text` | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))` | |
| `published_at` | `timestamptz` | `NULL` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_blog_posts_status_pub (status, published_at DESC)`.

### 2.19 `contact_messages`
Visitor contact form submissions.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `sender_name` | `text` | `NOT NULL` | |
| `sender_email` | `text` | `NOT NULL` | |
| `subject` | `text` | `NOT NULL DEFAULT ''` | |
| `message` | `text` | `NOT NULL` | |
| `ip_hash` | `text` | `NULL` | `HMAC-SHA256(ip, HASH_SECRET_SALT)` for abuse audit |
| `is_read` | `boolean` | `NOT NULL DEFAULT false` | |
| `is_archived` | `boolean` | `NOT NULL DEFAULT false` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_contact_messages_created (created_at DESC)`, `INDEX idx_contact_messages_unread (is_read, is_archived)`.

### 2.20 `analytics_events`
Visitor page views, project clicks, and resume downloads.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `event_type` | `text` | `NOT NULL CHECK (event_type IN ('page_view','project_view','blog_view','resume_download','outbound_click'))` | |
| `path` | `text` | `NOT NULL` | |
| `entity_id` | `uuid` | `NULL` | Optional project/post/resume ID |
| `referrer` | `text` | `NULL` | |
| `session_hash` | `text` | `NULL` | `HMAC-SHA256(session, HASH_SECRET_SALT)` |
| `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_analytics_events_type_created (event_type, created_at DESC)`, `INDEX idx_analytics_events_entity (entity_id)`.

### 2.21 `admin_audit_logs`
Immutable log of significant administrative actions.

| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `admin_user_id` | `uuid` | `NULL REFERENCES auth.users(id) ON DELETE SET NULL` | |
| `action` | `text` | `NOT NULL` | e.g. `'publish_sections'`, `'delete_project'` |
| `entity_type` | `text` | `NOT NULL` | Table or domain name |
| `entity_id` | `text` | `NULL` | |
| `summary` | `text` | `NOT NULL` | Human-readable description |
| `diff` | `jsonb` | `NULL` | Optional before/after snapshot |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

- **Indexes:** `INDEX idx_audit_logs_created (created_at DESC)`.

---

## 3. Row Level Security (RLS) Matrix

Every table has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- `anon`: unauthenticated public visitors (and any signed-in user not in `admins`).
- `admin`: authenticated user where `public.is_admin()` is `true`.

| Table | `anon` SELECT | `anon` INSERT | `anon` UPDATE | `anon` DELETE | `admin` SELECT | `admin` INSERT | `admin` UPDATE | `admin` DELETE |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `admins` | No | No | No | No | Yes (`user_id = auth.uid()`) | No (SQL/service only) | No | No |
| `profiles` | Yes (`stage = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `themes` | Yes (`stage = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `site_settings` | Yes (`stage = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `site_sections` | Yes (`stage = 'published' AND is_enabled = true`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `navigation_items` | Yes (`stage = 'published' AND is_enabled = true`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `projects` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `project_media` | Yes (parent project `status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `skill_categories` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `skills` | Yes (`status = 'published'` & parent category published) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `education` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `experience` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `achievements` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `currently_exploring` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `social_links` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `blog_posts` | Yes (`status = 'published'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `media_assets` | Yes (`is_public = true AND storage_bucket = 'portfolio-public'`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `resume_assets` | Yes (`status = 'published' AND is_active = true`) | No | No | No | Yes (all) | Yes | Yes | Yes |
| `contact_messages` | No | No* | No | No | Yes (all) | No* | Yes | Yes |
| `analytics_events` | No | No* | No | No | Yes (all) | No* | No | Yes |
| `admin_audit_logs` | No | No | No | No | Yes (all) | Yes | No | No |

> **\*Note on `contact_messages` and `analytics_events`:** Direct `anon` `INSERT` via PostgREST is intentionally denied so visitors cannot bypass rate limiting. Public writes go exclusively through `/api/contact` and `/api/analytics`, which validate with Zod, enforce IP rate limiting, and insert using the server-only `service_role` client.

---

## 4. Supabase Storage Policies

Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `application/pdf` (**`image/svg+xml` is explicitly disallowed** to prevent stored XSS). Maximum file size: **5 MB**.

- **Bucket `portfolio-public`** (publicly readable **only** for published media):
  - `anon` `SELECT`: Allowed on `portfolio-public` objects.
  - `admin` `INSERT` / `UPDATE` / `DELETE`: Allowed iff `public.is_admin()` is `true` and MIME/size constraints pass.
- **Bucket `portfolio-private`** (draft/unpublished media, resumes, and certificates):
  - `anon` `SELECT` / `INSERT` / `UPDATE` / `DELETE`: **Denied** (zero anonymous access).
  - `admin` `SELECT` / `INSERT` / `UPDATE` / `DELETE`: Allowed iff `public.is_admin()` is `true` and MIME/size constraints pass.
  - **Signed URLs:** Server-side routes generate short-lived signed URLs for admin previews of draft assets and for public downloads of active `published` resumes (`resume_assets`). Resume files remain private. Certificate images are moved to `portfolio-public` when their achievement is published and moved back to private storage when unpublished or archived.
