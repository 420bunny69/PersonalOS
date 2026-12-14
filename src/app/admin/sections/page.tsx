import type { Metadata } from "next";
import { SectionsEditor } from "@/components/admin/sections/sections-editor";
import { getDraftSections } from "@/lib/db/admin-sections";

export const metadata: Metadata = {
  title: "Sections | PersonalOS Admin",
};

export default async function AdminSectionsPage() {
  const sections = await getDraftSections();

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Layout</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Homepage sections
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Configure the visibility, order, content labels, and settings of each
          homepage section.
        </p>
      </header>
      <SectionsEditor sections={sections} />
    </div>
  );
}
