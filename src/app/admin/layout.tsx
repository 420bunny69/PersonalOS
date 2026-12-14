import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/require-admin";
import { signOutAdmin } from "@/app/(auth)/admin/login/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Admin | PersonalOS",
  robots: { index: false, follow: false },
};

async function AdminGuard({ children }: { children: React.ReactNode }) {
  const { admin } = await requireAdmin();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
            <Link href="/admin" className="text-sm font-semibold tracking-tight">
              PersonalOS Admin
            </Link>
            <nav aria-label="Admin navigation" className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <Link href="/admin/projects" className="hover:text-foreground">
                Projects
              </Link>
              <Link href="/admin/sections" className="hover:text-foreground">
                Sections
              </Link>
              <Link href="/admin/skills" className="hover:text-foreground">
                Skills
              </Link>
              <Link href="/admin/social-links" className="hover:text-foreground">
                Social links
              </Link>
              <Link href="/admin/profile" className="hover:text-foreground">
                Profile
              </Link>
              <Link href="/admin/experience" className="hover:text-foreground">
                Education & activities
              </Link>
              <Link href="/admin/resume" className="hover:text-foreground">
                Resume
              </Link>
              <Link href="/preview" className="hover:text-foreground">
                Preview
              </Link>
              <Link href="/" className="hover:text-foreground">
                Public Site
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {admin.email}
            </span>
            <form action={signOutAdmin}>
              <Button type="submit" variant="outline" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Verifying admin session...
        </div>
      }
    >
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
