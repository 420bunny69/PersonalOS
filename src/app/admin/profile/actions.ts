"use server";

import { requireAdminAction } from "@/lib/auth/require-admin";
import {
  revalidateContentViews,
  writeContentAudit,
} from "@/lib/admin/content-action-helpers";
import { profileSchema } from "@/lib/validation/admin-content";

export type ProfileActionResult =
  | { success: true; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export async function saveDraftProfile(
  input: unknown
): Promise<ProfileActionResult> {
  const session = await requireAdminAction();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted profile fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { data: updated, error } = await session.supabase
    .from("profiles")
    .update(parsed.data)
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[admin/profile] Could not save draft profile", {
      code: error.code,
    });
    return {
      success: false,
      error: "Could not save the draft profile. Please try again.",
    };
  }
  if (!updated) {
    return {
      success: false,
      error: "The draft profile row is missing. Restore the required seed row before saving.",
    };
  }

  const auditError = await writeContentAudit(session, {
    action: "update_draft_profile",
    entityType: "profiles",
    entityId: updated.id,
    summary: "Updated the draft profile.",
    diff: { stage: "draft" },
  });
  revalidateContentViews({ public: false, profile: true });
  return {
    success: true,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function publishDraftProfile(): Promise<ProfileActionResult> {
  const session = await requireAdminAction();
  const { error } = await session.supabase.rpc("publish_profile");
  if (error) {
    console.error("[admin/profile] Could not publish profile", {
      code: error.code,
    });
    return {
      success: false,
      error:
        error.code === "42501"
          ? "Admin access is required to publish the profile."
          : "Could not publish the profile. Please try again.",
    };
  }

  const { data: published, error: profileError } = await session.supabase
    .from("profiles")
    .select("id")
    .eq("stage", "published")
    .maybeSingle();
  if (profileError || !published) {
    console.error("[admin/profile] Published profile could not be verified", {
      code: profileError?.code,
    });
    revalidateContentViews({ public: true, profile: true });
    return {
      success: false,
      error:
        "The publish request completed, but the published profile could not be verified. Refresh before retrying.",
    };
  }

  const auditError = await writeContentAudit(session, {
    action: "publish_profile",
    entityType: "profiles",
    entityId: published.id,
    summary: "Published the draft profile.",
    diff: { stage: "published" },
  });
  revalidateContentViews({ public: true, profile: true });
  return {
    success: true,
    ...(auditError ? { warning: auditError } : {}),
  };
}
