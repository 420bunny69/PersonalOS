# PersonalOS Architecture Decisions (`DECISIONS.md`)

This file records key architectural and security decisions made for PersonalOS so they can be defended clearly and revisited if requirements change.

---

## ADR-001: Shared-Store Rate Limiting for Public Write Endpoints

- **Context:** `POST /api/contact` and `POST /api/analytics` are public endpoints hosted on Vercel Serverless Functions.
- **Decision:** Use a **shared store** (Upstash Redis via Vercel integration, or a PostgreSQL rate-limit counter table + RPC in Supabase) instead of an in-memory `Map` or process-local sliding window.
- **Why:**
  1. Vercel serverless functions scale horizontally across isolated instances and experience frequent cold starts; an in-memory rate limiter resets on every cold start and is trivially bypassed when concurrent requests hit different instances.
  2. A shared store enforces a single consistent rate-limit counter per IP/route across all serverless invocations.
  3. **Upstash Redis** offers sub-millisecond atomic increments with built-in TTL expiration; a **PostgreSQL counter table** avoids adding another external service if zero extra infra is preferred. Either satisfies the shared-state requirement.

---

## ADR-002: Two-Bucket Storage Isolation & Disallowing SVG Uploads

- **Context:** The portfolio stores public project screenshots/avatars alongside unpublished drafts, resumes, and certificates.
- **Decision:**
  1. Split Storage into `portfolio-public` (only published media) and `portfolio-private` (draft/unpublished media, resumes, and certificates, accessed via short-lived server-signed URLs).
  2. Explicitly disallow `image/svg+xml` in upload validation and Storage bucket MIME policies.
- **Why:**
  1. Putting draft or sensitive assets (like resumes/certificates) in a public bucket allows anyone who guesses or enumerates a path to read them, bypassing database RLS. Separating `portfolio-private` with `anon` access denied guarantees draft/private files cannot leak.
  2. SVG files can embed `<script>` tags and event handlers, creating a stored-XSS vector if served from the same origin or opened directly in a browser.

---

## ADR-003: Secret-Salt Hashing for `ip_hash` and `session_hash`

- **Context:** `contact_messages.ip_hash` and `analytics_events.session_hash` are stored for abuse prevention and privacy-preserving analytics without storing raw IP addresses.
- **Decision:** Hash using `HMAC-SHA256(value, HASH_SECRET_SALT)` where `HASH_SECRET_SALT` is a server-only environment variable.
- **Why:** Unsalted SHA-256 over IPv4 addresses (only ~4.3 billion possibilities) is trivial to reverse via precomputed rainbow tables. A server-only secret salt prevents reversing stored hashes even if database rows are exposed.

---

## ADR-004: Content Row Edit Semantics vs. Config Stage Isolation

- **Context:** Draft vs. published behavior must be predictable for a single-owner CMS without overcomplicating content tables.
- **Decision:**
  - **Content collections** (`projects`, `skills`, `education`, etc.): New items start as `status = 'draft'`. Edits to already-published rows go live immediately on save, and both saving a published row and unpublishing a row must trigger Next.js cache revalidation (`revalidateTag`).
  - **Configuration/layout singletons** (`profiles`, `site_settings`, `site_sections`, `themes`, `navigation_items`): Maintain separate `stage = 'draft'` and `stage = 'published'` rows so layout, theme, and profile changes can be previewed on `/preview` and published atomically.

---

## ADR-005: Server-Only Inserts for `contact_messages` and `analytics_events`

- **Context:** Visitors must be able to submit contact forms and record analytics events, but must never read them or spam the database directly.
- **Decision:** Deny all `anon` RLS policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) on `contact_messages` and `analytics_events`. All public writes go through `/api/contact` and `/api/analytics`, which validate with Zod, enforce shared-store rate limits, and insert using the server-only `service_role` client.
- **Why:** Allowing `anon INSERT` in RLS would let any attacker bypass Next.js validation and rate limiting by calling Supabase PostgREST directly with the public `anon` key.
