\# PersonalOS



Single-owner portfolio plus private CMS. Full requirements: docs/SPEC.md.

Read the relevant spec section before planning. Record decisions in docs/DECISIONS.md.



\## Stack

Next.js (App Router), React, TypeScript strict, Tailwind CSS, shadcn/ui, Motion,

Supabase (Postgres, Auth, Storage, RLS), React Hook Form, Zod, dnd-kit, Tiptap,

Recharts, Lucide. Deploy on Vercel.

Check current official docs before using a library API. Ask before adding a dependency.



\## Architecture

\- Portfolio content comes from the database. Never hardcode it in components.

\- Every public section is a component registered in one section registry.

&#x20; Each has a Zod schema for its config. Unknown or invalid sections are skipped

&#x20; and logged, never crash the page.

\- Server Components by default. Client Components only for interaction.

\- Database access lives in one data layer, with generated Supabase types.

\- The public site shows only published data.



\## Security (never break these)

\- Every table has RLS enabled in the same migration that creates it.

\- Admin means the user id is in the admins table. Being signed in is not enough.

\- Every admin mutation re-checks authorization on the server and validates with Zod.

\- The Supabase secret / service-role key never reaches client code or Git.

\- Sanitize rich text. Validate upload type and size on the server and in Storage policies.



\## Database

\- Change schema only through new files in supabase/migrations.

\- Never edit an applied migration. Never reset or drop a remote database.



\## Workflow

\- Work only on the current phase. List out-of-scope ideas, do not build them.

\- Before saying done: run lint, typecheck, tests and build, and show the output.

\- Never weaken or delete a test to make it pass. Explain the failure first.

\- Test UI changes in the browser at 375px and 1440px widths.

\- Small commits with clear messages. Do not push without asking.

\- Explain non-obvious choices briefly so I can defend them in an interview.

