# PersonalOS Development Roadmap

**First Release Scope:** **Phases 1–4** deliver a complete, secure, database-driven portfolio with a private Admin CMS and draft/published preview. Phases 5–8 build advanced modular layout controls, theming, integrations, and hardening on top of the same schema without requiring a schema rewrite.

---

## Phase 1: Foundation & Skeleton Deployment

### Scope
- Initialize Next.js (App Router, TypeScript `strict: true`), Tailwind CSS, shadcn/ui, Lucide React, and Motion.
- Check current official docs for Next.js (middleware vs. `proxy.ts`, caching APIs such as `use cache` / `revalidateTag`) and Supabase (current publishable/secret key naming vs. legacy anon/service_role), and update `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, and `docs/ROADMAP.md` if they differ.
- Configure ESLint, TypeScript checks, test runner (Vitest), and `npm run build` scripts.
- Create Supabase project and configure environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `HASH_SECRET_SALT`, and shared rate-limit store credentials if using Upstash Redis).
- Establish the base folder structure (`src/app`, `src/components`, `src/lib`) and `/api/health` route.
- **Deploy a skeleton application to Vercel** connected to the GitHub repository.

### Acceptance Criteria
- [ ] Official Next.js and Supabase docs are verified and any API/naming differences are reflected in `docs/`.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` pass cleanly locally.
- [ ] Skeleton app is live on a Vercel URL and `/api/health` returns `200 OK`.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is never exposed to client bundles or committed to Git.

---

## Phase 2: Database, Auth & Storage

### Scope
- Author SQL migrations in `supabase/migrations/` for all 21 tables defined in `docs/SCHEMA.md` (including `admins`, `project_media`, `currently_exploring`, and draft/published `status` & `stage` columns).
- Enable RLS on every table in the same migration that creates it, and implement `public.is_admin()`.
- Create atomic publish RPC functions (`publish_site_config`, `publish_site_sections`, etc.) and seed initial `draft`/`published` singleton rows (`profiles`, `site_settings`, `themes`, `site_sections`).
- Configure Supabase Auth (disable public signups), seed owner in `admins`, implement `src/middleware.ts`, `/admin/login`, and `requireAdmin()`.
- Configure `portfolio-public` (published media only) and `portfolio-private` (draft media, resumes, certificates; signed URLs only) Supabase Storage buckets with MIME type (no `image/svg+xml`) & 5 MB size limits and RLS policies.
- Generate `src/lib/supabase/types.ts` and build the typed data layer (`src/lib/db/`).

### Acceptance Criteria
- [ ] All migrations apply cleanly to Supabase; RLS is enabled on 100% of tables.
- [ ] Unauthenticated (`anon`) queries return only `published` rows and receive `0` rows (or permission denied) for `draft` rows, `contact_messages`, `analytics_events`, `admins`, and `admin_audit_logs`.
- [ ] Signed-in non-admin users are rejected by `requireAdmin()` and RLS `is_admin()` checks.
- [ ] Admin can sign in at `/admin/login` and access `/admin`; unauthenticated requests to `/admin` or `/preview` redirect to `/admin/login`.
- [ ] Storage rejects disallowed MIME types (including `image/svg+xml`) and files > 5 MB; `anon` has zero access to `portfolio-private`.

---

## Phase 3: Public Portfolio & Section Registry

### Scope
- **Build the Section Registry** (`src/lib/sections/registry.ts`) with Zod config schemas, safe skip-and-log handling for unknown/invalid sections, and `<SectionRenderer />`.
- Implement public section components: Hero, About, Featured Projects, Technical Skills, Education, Experience & Activities, Achievements, Currently Exploring, Contact.
- Implement `/projects/[slug]` detail page with `project_media` gallery, objectives, challenges, outcomes, features, and links.
- Implement validated & shared-store rate-limited `POST /api/contact` (with honeypot) and `POST /api/analytics` (no public reads, secret-salt `ip_hash` and `session_hash`).
- Apply published `site_settings` and default `themes` CSS variables in `/(public)/layout.tsx`.
- Configure `unstable_cache` / `revalidateTag('portfolio:published')` for public reads.

### Acceptance Criteria
- [ ] Homepage renders dynamically from `site_sections` (`stage = 'published'`, `is_enabled = true`) via the Section Registry.
- [ ] Unknown `section_key` or invalid `config` JSONB is skipped and logged without crashing the page.
- [ ] Public routes display zero `draft` or `archived` content.
- [ ] `/projects/[slug]` renders full project details and ordered `project_media` (returns `404` for draft projects).
- [ ] `POST /api/contact` validates input with Zod, enforces rate limits (`429` when exceeded), and stores messages without exposing any `GET` endpoint.
- [ ] Layout passes visual inspection at `375px` (mobile) and `1440px` (desktop) with no horizontal overflow.

---

## Phase 4: Admin CMS (First Release Milestone)

### Scope
- Build `/admin` dashboard layout, navigation sidebar, overview metrics, and global **Preview** / **Publish** controls.
- Implement CRUD editors (React Hook Form + Zod + Server Actions with `requireAdmin()`) for:
  - Profile (`profiles` draft) & Social Links
  - Projects (`projects` + `project_media` upload/ordering/cover selection)
  - Skills & Skill Categories
  - Education, Experience & Activities, Achievements, Currently Exploring
  - Resume upload & active version toggle (`resume_assets`)
- Implement `/preview` and `/preview/projects/[slug]` routes (admin-only, `force-dynamic`) showing `draft` config + `draft`/`published` content.
- Trigger `revalidateTag('portfolio:published')` (and entity tags) on every content save of a published item, on unpublish, and on config/layout publish; log significant actions to `admin_audit_logs`.

### Acceptance Criteria
- [ ] Admin can create, edit, reorder, archive, and publish every Phase 3 content entity without touching code.
- [ ] New content items start as `draft` and stay hidden from `/` (visible only on `/preview` to the authenticated admin) until published; edits to already-published content rows go live on save and trigger cache revalidation; unpublishing a row removes it from `/` via cache revalidation; draft edits to Profile/config remain isolated on `/preview` until published.
- [ ] Every Admin Server Action rejects unauthenticated or non-admin callers and invalid Zod payloads.
- [ ] All checks (`lint`, `typecheck`, `tests`, `build`) pass and First Release is deployed and verified on Vercel at `375px` and `1440px`.

---

## Phase 5: Modular Layout Engine

### Scope
- Build `/admin/sections` UI to manage `site_sections` (`stage = 'draft'`):
  - Enable/disable sections
  - Drag-and-drop reordering with `dnd-kit`
  - Edit section title, description, and schema-driven `config` settings (e.g., project grid columns, max items)
- Publish `site_sections` draft -> published atomically and revalidate public cache.

### Acceptance Criteria
- [ ] Admin can reorder sections via drag-and-drop, toggle visibility, and change section config in draft.
- [ ] Changes appear immediately on `/preview` and go live on `/` only after clicking Publish.

---

## Phase 6: Appearance, Navigation & Publishing

### Scope
- Build `/admin/appearance` Theme Editor (light/dark/system default, color tokens, typography, border radius/spacing, preset selector) writing to `themes` (`stage = 'draft'`).
- Build Navigation & Footer manager (`navigation_items` draft -> published) and SEO/OG metadata editor (`site_settings`).

### Acceptance Criteria
- [ ] Admin can customize theme tokens and preview them on `/preview` without affecting the live site until published.
- [ ] Public site applies published theme CSS variables, dark/light mode, navigation links, and SEO metadata.

---

## Phase 7: Integrations & Advanced Features

### Scope
- **GitHub Integration:** `github` section in registry fetching public repos/stats for `site_settings.github_username` with caching.
- **Blog / Learning Journal:** `/admin/blog` with Tiptap editor + HTML sanitization (`src/lib/security/sanitize.ts`), plus `/blog` and `/blog/[slug]` public routes and `blog` section.
- **Media Library:** `/admin/media` browser for uploading, tagging, and reusing `media_assets` across entities.
- **Inbox & Analytics:** `/admin/messages` (mark read/archive/delete) and `/admin/analytics` (Recharts traffic & engagement charts).
- **Audit Logs:** `/admin/audit` read-only viewer for `admin_audit_logs`.

### Acceptance Criteria
- [ ] Blog rich text is sanitized server-side before storage/render (no XSS vectors).
- [ ] GitHub API failures degrade gracefully without breaking the homepage.
- [ ] Analytics charts and contact inbox work end-to-end for admin; zero public access.

---

## Phase 8: Hardening, Testing & Production Polish

### Scope
- Expand automated test suite: unit tests (Zod schemas, section registry, sanitizers, rate limiter), integration tests (RLS policies, Server Actions auth), and E2E tests (Playwright at `375px` and `1440px`).
- SEO & performance polish: dynamic `sitemap.xml`, `robots.txt`, OpenGraph images, Lighthouse audit.
- Custom domain configuration and production monitoring on Vercel.

### Acceptance Criteria
- [ ] Full test suite passes with zero skipped/relaxed assertions.
- [ ] Lighthouse Performance, Accessibility, Best Practices, and SEO scores meet production targets (`>= 90`).
- [ ] Custom domain, SSL, and production Supabase backups/policies verified.
