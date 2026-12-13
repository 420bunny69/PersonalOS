# PersonalOS Architecture

This document defines the folder structure, rendering and caching strategy, data flow, authentication and authorization model, and the section registry contract for PersonalOS.

---

## 1. Tech Stack Overview

- **Framework:** Next.js (App Router), React, TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide React, Motion
- **Forms & Validation:** React Hook Form, Zod
- **CMS & Visualization:** Tiptap (rich text, Phase 7), dnd-kit (drag-and-drop, Phase 5), Recharts (analytics, Phase 7)
- **Backend & Data:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Hosting:** Vercel (frontend + Route Handlers / Server Actions), Supabase Cloud (DB, Auth, Storage)

---

## 2. Folder Structure

```text
d:\PersonalOS\
├── docs/
│   ├── SPEC.md                     # Product specification
│   ├── ARCHITECTURE.md             # System architecture (this file)
│   ├── SCHEMA.md                   # Database schema & RLS matrix
│   ├── ROADMAP.md                  # Phased delivery & acceptance criteria
│   └── DECISIONS.md                # Architecture Decision Records (ADRs)
├── supabase/
│   ├── config.toml                 # Local Supabase CLI config
│   └── migrations/                 # Sequential SQL migrations (never edit applied files)
├── public/                         # Static fallback assets (favicon, placeholder SVG)
├── src/
│   ├── app/
│   │   ├── (auth)/admin/login/     # Public sign-in route, outside the protected admin layout
│   │   ├── (public)/               # Public portfolio routes (published data only)
│   │   │   ├── layout.tsx          # Public shell: theme CSS vars, nav, footer
│   │   │   ├── page.tsx            # Dynamic homepage driven by site_sections
│   │   │   ├── projects/
│   │   │   │   └── [slug]/page.tsx # Project detail page
│   │   │   └── blog/               # Phase 7: /blog & /blog/[slug]
│   │   ├── (preview)/              # Authenticated draft preview routes
│   │   │   └── preview/
│   │   │       ├── layout.tsx      # Admin-gated preview banner
│   │   │       ├── page.tsx        # Shows section config + draft/published projects
│   │   │       └── projects/
│   │   │           └── [slug]/page.tsx
│   │   ├── admin/                  # Private CMS routes (auth + admins table required)
│   │   │   ├── layout.tsx          # Admin shell + requireAdmin() guard
│   │   │   ├── page.tsx            # Dashboard overview
│   │   │   ├── profile/            # Draft profile editor + publish_profile action
│   │   │   ├── projects/           # Project CRUD, media ordering, publish actions
│   │   │   ├── skills/             # Skill category and skill CRUD + ordering
│   │   │   ├── social-links/       # Social link CRUD + ordering
│   │   │   ├── experience/page.tsx # Education, experience, achievements, exploring
│   │   │   ├── sections/page.tsx   # Phase 5: section order, visibility, config
│   │   │   ├── appearance/page.tsx # Phase 6: theme & site settings
│   │   │   ├── media/page.tsx      # Phase 4/7: resume & media library
│   │   │   ├── blog/page.tsx       # Phase 7: Tiptap blog editor
│   │   │   ├── messages/page.tsx   # Phase 7: contact inbox
│   │   │   └── analytics/page.tsx  # Phase 7: traffic & engagement charts
│   │   ├── api/
│   │   │   ├── health/route.ts     # Phase 1: Vercel deployment health check
│   │   │   ├── contact/route.ts    # Validated & rate-limited public contact submission
│   │   │   ├── analytics/route.ts  # Validated & rate-limited public event ingestion
│   │   │   └── revalidate/route.ts # Optional webhook / manual cache invalidation
│   │   ├── layout.tsx              # Root layout (fonts, metadata base)
│   │   └── globals.css             # Tailwind + CSS custom properties for theme tokens
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   ├── sections/               # Public section components (HeroSection, ProjectsSection, ...)
│   │   ├── section-renderer.tsx    # Iterates site_sections and renders via registry
│   │   ├── public/                 # Shared public UI (Navbar, Footer, ProjectCard, ThemeProvider)
│   │   └── admin/                  # Admin forms, tables, media picker, publish bar
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── public.ts           # Cookie-less anon client for cached public reads
│   │   │   ├── server.ts           # Cookie-bound SSR client for auth/admin/preview
│   │   │   ├── browser.ts          # Client-side Supabase client (login/upload)
│   │   │   ├── admin.ts            # Service-role client (server-only, never imported in client)
│   │   │   └── types.ts            # Generated Database types from Supabase CLI
│   │   ├── auth/
│   │   │   └── require-admin.ts    # Verifies Supabase user + admins table membership
│   │   ├── db/                     # Single data layer (all queries & mutations live here)
│   │   │   ├── portfolio.ts        # Aggregated read queries for public & preview
│   │   │   ├── admin-projects.ts   # Authenticated admin project and image queries
│   │   │   ├── admin-content.ts    # Authenticated skills, social links, and profile queries
│   │   │   ├── sections.ts         # Section config queries & publish RPCs
│   │   │   └── ...                 # Domain modules per entity
│   │   ├── sections/
│   │   │   ├── registry.ts         # Central Section Registry + Zod config schemas
│   │   │   └── schemas.ts          # Zod schemas for each section's config JSONB
│   │   ├── security/
│   │   │   ├── rate-limit.ts       # Shared-store sliding-window limiter (Upstash Redis)
│   │   │   ├── hash.ts             # Secret-salt hashing for ip_hash & session_hash
│   │   │   ├── sanitize.ts         # Rich-text HTML sanitization (DOMPurify / isomorphic)
│   │   │   └── upload.ts           # MIME type (no SVG) & file size validation
│   │   └── validation/             # Shared Zod schemas for forms & Server Actions
│   ├── proxy.ts                    # Next.js 16 network boundary: refreshes Supabase session; protects /admin/* & /preview/*
└── tests/                          # Unit & integration tests (Vitest / Playwright)
```

---

## 3. Draft vs. Published & Preview Isolation

PersonalOS separates **content collections** from **configuration/layout singletons**:

1. **Content Collections** (`projects`, `blog_posts`, `skills`, `skill_categories`, `education`, `experience`, `achievements`, `currently_exploring`, `social_links`, `resume_assets`):
   - Each row has a `status` column: `'draft' | 'published' | 'archived'`.
   - **New items start as `'draft'`.**
   - **Edits to already-published content rows go live on save.** Every content save (when `status = 'published'`) and every unpublish (`'published'` → `'draft'` or `'archived'`) **must** trigger cache revalidation (`revalidateTag('portfolio:published')` and entity-specific tags).
   - Public routes and anonymous RLS policies only return `status = 'published'`.
2. **Configuration & Layout Tables** (`site_sections`, `site_settings`, `themes`, `navigation_items`, `profiles`):
   - Each row belongs to an explicit `stage`: `'draft' | 'published'`.
   - Admin edits always target `stage = 'draft'`.
   - Publishing copies `stage = 'draft'` rows to `stage = 'published'` inside an atomic PostgreSQL transaction (via `publish_*` RPC functions), then triggers Next.js cache revalidation.
   - **Why this prevents preview leaks:** Public queries filter on `stage = 'published'` and are enforced by PostgreSQL RLS (`anon` cannot `SELECT` any `stage = 'draft'` or `status = 'draft'` row).
3. **Media & Storage Isolation:**
   - **Public bucket (`portfolio-public`):** Stores only assets associated with published content. `image/svg+xml` is disallowed to prevent stored-XSS payloads.
   - **Private bucket (`portfolio-private`):** Stores draft/unpublished media, resumes, and certificate images. Unreadable to `anon`; admin previews use short-lived server-generated signed URLs. Project and certificate images are promoted to `portfolio-public` when published and moved back to private storage when unpublished. Resume PDFs always remain private and are downloaded through a server route that creates a fresh short-lived signed URL.

---

## 4. Rendering & Caching Strategy

| Route Group | Rendering Mode | Supabase Client | Caching / Revalidation |
| :--- | :--- | :--- | :--- |
| `/(public)/*` | Server Components with request-time data reads | `createPublicClient()` (`publishable` key, no cookies) | Public data is read per request so direct database edits to published section order/visibility are visible on refresh. Reads do not use a persistent cache until external database edits can invalidate it. |
| `/(preview)/*` | Dynamic SSR (`force-dynamic`) | `createServerClient()` (authenticated admin cookies) | Never cached. Reads `stage = 'draft'` and `status IN ('draft', 'published')`. |
| `/admin/*` | Dynamic SSR (`force-dynamic`) | `createServerClient()` (authenticated admin cookies) | Never cached. Every page and Server Action calls `requireAdmin()`. |
| `/api/contact`, `/api/analytics`, `/api/resume/download` | Dynamic Route Handlers | `createAdminClient()` (`SUPABASE_SECRET_KEY`, server-only) | No cache. Contact and analytics validate with Zod + shared-store rate limits before inserting. Resume download reads only the active published metadata and redirects to a fresh, short-lived private signed URL. |

**Key Rule:** Public reads never use `SUPABASE_SECRET_KEY`. Using the publishable (`anon`) client for public reads ensures PostgreSQL RLS acts as an independent security boundary even if a query forgets a `.eq('status', 'published')` filter.

---

## 5. Data Flow

### Public Read Flow
1. Visitor requests `/`.
2. `src/app/page.tsx` calls `getPublishedPortfolio()` in `src/lib/db/portfolio.ts` inside a request-time Suspense boundary.
3. `getPublishedPortfolio()` waits for `connection()` and uses `createPublicClient()` (`publishable` key, no cookies) to fetch:
   - `site_settings` (`stage = 'published'`)
   - `themes` (referenced active theme, `stage = 'published'`)
   - `site_sections` (`stage = 'published'`, `is_enabled = true`, ordered by `display_order ASC`)
   - Data for enabled sections (projects, skills, profile, etc., all explicitly filtered to published status in addition to RLS), published certificate media, and whether an active published resume exists.
4. `<SectionRenderer />` maps each `site_sections` row through `sectionRegistry`, validates `config` with Zod, skips & logs unknown/invalid sections, and renders Server/Client Components.

### Admin Mutation & Publish Flow
1. Admin submits a form in `/admin/...` (project input uses the shared Zod schema).
2. Server Action runs:
   - Calls `await requireAdminAction()` (verifies `auth.getUser()` AND row in `admins`).
   - Re-validates input with Zod on the server.
   - For content collections: new items are created as `status = 'draft'`. Edits to already-published rows go live on save and immediately call `revalidateTag('portfolio:published')` (plus entity tags); unpublishing a row also triggers cache revalidation.
   - For the profile singleton: updates only the `stage = 'draft'` row; profile publishing calls the existing `publish_profile()` RPC to copy draft values to the published row.
   - For configuration/layout singletons: writes to `stage = 'draft'` via `createServerClient()` (RLS enforces `is_admin()`).
   - Writes an entry to `admin_audit_logs` for significant actions (publish, unpublish, delete, settings change).
   - Project and certificate images are first uploaded to `portfolio-private`; publishing copies them to `portfolio-public` and updates asset metadata before removing private copies. Unpublishing or archiving an achievement moves its certificate image back to private storage.
   - Resume PDFs stay in `portfolio-private`. The `set_active_resume(p_id)` RPC checks `is_admin()`, serializes the operation, and switches the active resume in one transaction; a partial unique index prevents more than one `is_active = true` row. Public download requests query only the active published resume, generate a fresh 60-second signed URL on the server, and redirect without caching. The public link records a `resume_download` event by calling the existing `/api/analytics` endpoint; it never writes to resume metadata.
3. Admin opens `/preview` (verified by `requireAdmin()`), which displays section configuration and draft/published project records; `/preview/projects/[slug]` includes signed previews of private images.
4. Admin clicks **Publish** -> Server Action updates `status = 'published'`, calls `revalidateTag('portfolio:published', { expire: 0 })` and revalidates the relevant public and admin paths.

### Public Write Flow (Contact & Analytics)
1. Visitor submits contact form or triggers a page/project/resume event.
2. Client sends `POST /api/contact` or `POST /api/analytics`.
3. Route Handler:
   - Checks honeypot field (for contact form) and request origin.
   - Enforces IP-based rate limits using the **shared Upstash Redis store** (`src/lib/security/rate-limit.ts`): contact is 5/hour/IP and analytics is 120/minute/IP. IPs used as limiter identifiers are HMACed with `HASH_SECRET_SALT`.
   - Parses and validates payload with Zod (rejects oversized/invalid payloads with `400`).
   - Checks the contact honeypot and computes `ip_hash` / `session_hash` using HMAC-SHA256 with a server-only secret salt (`HASH_SECRET_SALT`) so raw IPs/sessions are never stored and hashes resist rainbow-table attacks.
   - Inserts row using `createAdminClient()` (`service_role` server-only).
   - Returns `201 Created` (no data echoed back; `anon` has zero `SELECT` access on `contact_messages` or `analytics_events`).

---

## 6. Authentication & Authorization Flow

```text
Request to /admin/* or /preview/*
  │
  ▼
src/proxy.ts (Next.js 16 network boundary, formerly middleware.ts)
  ├─ Refreshes Supabase Auth session cookie
  ├─ Unauthenticated on /admin/* (except /admin/login) or /preview/* ──► Redirect /admin/login
  │
  ▼
Server Component / Server Action / Route Handler
  ├─ Calls requireAdmin() in src/lib/auth/require-admin.ts
  ├─ 1. supabase.auth.getUser()  (verifies JWT with Supabase Auth server)
  ├─ 2. SELECT 1 FROM admins WHERE user_id = user.id
  ├─ Missing user or not in admins ──► Redirect /admin/login (or throw 403 in actions)
  │
  ▼
PostgreSQL RLS (Defense in Depth)
  └─ Every admin policy checks public.is_admin() -> EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid())
```

- **No public signup:** Supabase Auth public signups are disabled in project settings; `/admin/login` exposes only sign-in.
- **Admin bootstrapping:** The owner's `auth.users.id` is inserted into `public.admins` via SQL seed/migration or Supabase SQL Editor.

---

## 7. Section Registry Contract

Every public portfolio section is registered in `src/lib/sections/registry.ts`. The database (`site_sections`) controls **which** sections render, **in what order**, and **with what configuration**, while the registry binds each `section_key` to a Zod schema and a React component.

### Registry Interface

```ts
import { z } from 'zod';
import type { ComponentType } from 'react';
import type { PortfolioData } from '@/lib/db/portfolio';
import type { Tables } from '@/lib/supabase/types';

export type SiteSectionRow = Tables<'site_sections'>;

export interface SectionComponentProps<TConfig> {
  section: SiteSectionRow;
  config: TConfig;
  data: PortfolioData;
  mode: 'published' | 'draft';
}

export interface SectionDefinition<TSchema extends z.ZodTypeAny = z.ZodTypeAny> {
  key: string;
  label: string;
  configSchema: TSchema;
  defaultConfig: z.infer<TSchema>;
  Component: ComponentType<SectionComponentProps<z.infer<TSchema>>>;
}
```

### Safe Rendering Rules (`<SectionRenderer />`)

1. Iterate through `sections` sorted by `display_order ASC`, keeping only `is_enabled === true`.
2. Look up `const def = sectionRegistry[section.section_key]`.
3. If `!def`: log `[SectionRegistry] Unknown section_key "${section.section_key}" (id=${section.id}) — skipped.` and return `null`.
4. Validate `const parsed = def.configSchema.safeParse(section.config ?? {})`.
5. If `!parsed.success`: log `[SectionRegistry] Invalid config for "${section.section_key}" (id=${section.id}):` with `parsed.error.flatten()`, and return `null`.
6. Render `<def.Component section={section} config={parsed.data} data={data} mode={mode} />`.

### Worked Example: `projects` Section

**1. Zod Config Schema (`src/lib/sections/schemas.ts`)**

```ts
import { z } from 'zod';

export const projectsSectionConfigSchema = z.object({
  columns: z.union([z.literal(2), z.literal(3)]).default(3),
  maxItems: z.number().int().min(1).max(24).default(6),
  featuredOnly: z.boolean().default(false),
  showCategoryFilter: z.boolean().default(true),
  showViewAllLink: z.boolean().default(true),
});

export type ProjectsSectionConfig = z.infer<typeof projectsSectionConfigSchema>;
```

**2. Database Row (`site_sections`)**

```json
{
  "id": "b7f2c9a1-...",
  "section_key": "projects",
  "stage": "published",
  "title": "Featured Projects",
  "description": "Selected engineering and AI/ML builds.",
  "display_order": 3,
  "is_enabled": true,
  "config": {
    "columns": 3,
    "maxItems": 6,
    "featuredOnly": false,
    "showCategoryFilter": true,
    "showViewAllLink": true
  }
}
```

**3. Registry Entry (`src/lib/sections/registry.ts`)**

```ts
import { ProjectsSection } from '@/components/sections/projects-section';
import { projectsSectionConfigSchema } from './schemas';

export const sectionRegistry = {
  // ...other sections
  projects: {
    key: 'projects',
    label: 'Featured Projects',
    configSchema: projectsSectionConfigSchema,
    defaultConfig: projectsSectionConfigSchema.parse({}),
    Component: ProjectsSection,
  },
} as const satisfies Record<string, SectionDefinition>;
```

**4. Failure Handling Example**
- If a row has `"section_key": "testimonials"` (not yet registered), `<SectionRenderer />` logs a warning and skips it—the rest of the page renders normally.
- If a row has `"section_key": "projects"` with `"config": { "columns": 99 }`, `safeParse` fails, the validation error is logged, and the section is skipped without crashing the page.
