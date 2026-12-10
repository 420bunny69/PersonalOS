import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-xl rounded-xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Phase 1 Skeleton
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          PersonalOS
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Modular personal portfolio and private content management system.
          Foundation deployment is active.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button render={<Link href="/api/health" />} nativeButton={false}>
            Check Health Endpoint
          </Button>
        </div>
      </div>
    </main>
  );
}
