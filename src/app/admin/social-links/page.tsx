import type { Metadata } from "next";
import { SocialLinksEditor } from "@/components/admin/social-links/social-links-editor";
import { getAdminSocialLinks } from "@/lib/db/admin-content";

export const metadata: Metadata = {
  title: "Social Links | PersonalOS Admin",
};

export default async function AdminSocialLinksPage() {
  const links = await getAdminSocialLinks();
  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Content</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Social links
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage public profile links, visibility, and display order.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total links</p>
          <p className="mt-1 text-2xl font-semibold">{links.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Published</p>
          <p className="mt-1 text-2xl font-semibold">
            {links.filter(({ status }) => status === "published").length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Drafts</p>
          <p className="mt-1 text-2xl font-semibold">
            {links.filter(({ status }) => status === "draft").length}
          </p>
        </div>
      </div>
      <SocialLinksEditor links={links} />
    </div>
  );
}
