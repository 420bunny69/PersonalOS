import type { Metadata } from "next";
import { ProfileEditor } from "@/components/admin/profile/profile-editor";
import { getDraftProfile } from "@/lib/db/admin-content";

export const metadata: Metadata = {
  title: "Profile | PersonalOS Admin",
};

export default async function AdminProfilePage() {
  const profile = await getDraftProfile();
  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Configuration</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Profile
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Edit your draft profile and publish it when ready.
        </p>
      </header>
      {profile ? (
        <ProfileEditor profile={profile} />
      ) : (
        <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm leading-6">
          The required draft profile row is missing. Restore the singleton seed
          row before editing or publishing profile content.
        </p>
      )}
    </div>
  );
}
