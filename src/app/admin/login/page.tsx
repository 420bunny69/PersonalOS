import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/require-admin";
import { AdminLoginForm } from "./login-form";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const session = await getAdminSession();
  if (session.ok) {
    redirect("/admin");
  }

  const params = await searchParams;
  const nextPath =
    params.next &&
    (params.next.startsWith("/admin") || params.next.startsWith("/preview"))
      ? params.next
      : "/admin";

  const initialError =
    params.error === "forbidden"
      ? "Your account does not have admin permissions."
      : null;

  return <AdminLoginForm nextPath={nextPath} initialError={initialError} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-6 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Admin Sign In</h1>
          <p className="text-sm text-muted-foreground">
            Private access only. Public registration is disabled.
          </p>
        </div>
        <Suspense
          fallback={
            <div className="h-44 animate-pulse rounded-md bg-muted" />
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
