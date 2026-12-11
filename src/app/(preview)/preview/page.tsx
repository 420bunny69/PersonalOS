import { requireAdmin } from "@/lib/auth/require-admin";

export default async function PreviewPage() {
  await requireAdmin();

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Draft Preview</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Protected draft preview route. Draft section rendering will be wired in Phase 3 &amp; Phase 4.
      </p>
    </main>
  );
}
