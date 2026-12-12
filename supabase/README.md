# Supabase Setup & Seeding Guide

## Seed Files: Which to Run Where

| File | Contents | Local Dev | Staging / Production |
| :--- | :--- | :---: | :---: |
| `seed-essential.sql` | Required singleton rows (`themes`, `profiles`, `site_settings`, `site_sections`, `navigation_items`) for both `draft` and `published` stages with neutral placeholder text. | **Yes** | **Yes** |
| `seed-sample.sql` | Sample `projects`, `skill_categories`, and `skills` (including a draft project) for UI & RLS development. | **Yes** | **No** |

- `supabase/config.toml` configures `[db.seed]` to run both `seed-essential.sql` and `seed-sample.sql` automatically on local `supabase db reset`.
- For **staging or production**, run **only** `supabase/seed-essential.sql` (via the Supabase SQL Editor or `psql`) after applying `supabase/migrations/`.

## Linking, Migrations & Type Generation

```bash
# 1. Link your local workspace to your Supabase project
npm run db:link

# 2. Push SQL migrations to the linked remote Supabase project (supabase db push --remote)
npm run db:push

# 3. Regenerate TypeScript types into src/lib/supabase/types.ts
npm run db:types
```

## Bootstrapping the Owner Admin Account

Public sign-up is disabled (`enable_signup = false`). Create the owner user in **Supabase Dashboard → Authentication → Users**, then grant admin access in the SQL Editor:

```sql
INSERT INTO public.admins (user_id, email, role)
SELECT id, email, 'owner'
FROM auth.users
WHERE email = 'owner@example.com'
ON CONFLICT (user_id) DO NOTHING;
```

## Running Live RLS & Storage Tests

`tests/rls-policies.test.ts` creates its own throwaway non-admin and admin users via `SUPABASE_SECRET_KEY`, verifies `anon` / non-admin / `admin` isolation, and cleans up only the users, rows, and storage objects it created.

> **CI Note:** `tests/rls-policies.test.ts` is excluded from `.github/workflows/ci.yml` until a dedicated test Supabase project exists. Run it locally whenever verifying database/storage changes:

```bash
# Sets RUN_RLS_TESTS=1 and runs only tests/rls-policies.test.ts (fails loudly if Supabase env vars are missing)
npm run test:rls
```
