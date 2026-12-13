import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = {
  title: "Draft Preview | PersonalOS",
  robots: { index: false, follow: false },
};

async function PreviewGuard({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <span>Draft Preview Mode (Admin Only)</span>
          <Link href="/admin" className="underline">
            Back to Admin
          </Link>
        </div>
      </div>
      {children}
    </div>
  );
}

export default function PreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading preview...
        </div>
      }
    >
      <PreviewGuard>{children}</PreviewGuard>
    </Suspense>
  );
}
