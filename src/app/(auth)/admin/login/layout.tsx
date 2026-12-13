import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Sign In | PersonalOS",
  robots: { index: false, follow: false },
};

export default function AdminLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {children}
    </div>
  );
}
