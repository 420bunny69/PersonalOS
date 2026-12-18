import type { Metadata } from "next";
import { AppearanceEditor } from "@/components/admin/appearance/appearance-editor";
import { getAdminAppearance } from "@/lib/db/admin-appearance";

export const metadata: Metadata = {
  title: "Appearance | PersonalOS Admin",
};

export default async function AdminAppearancePage() {
  const appearance = await getAdminAppearance();

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Appearance</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Theme and site settings
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Configure draft colors, typography, site identity, and search metadata.
          Review changes in the private preview before publishing.
        </p>
      </header>
      <AppearanceEditor {...appearance} />
    </div>
  );
}
