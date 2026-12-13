import { revalidatePath, revalidateTag } from "next/cache";
import type { requireAdminAction } from "@/lib/auth/require-admin";

type AdminSession = Awaited<ReturnType<typeof requireAdminAction>>;

export async function writeContentAudit(
  session: AdminSession,
  entry: {
    action: string;
    entityType:
      | "skills"
      | "skill_categories"
      | "social_links"
      | "profiles"
      | "education"
      | "experience"
      | "achievements"
      | "currently_exploring"
      | "resume_assets";
    entityId?: string;
    summary: string;
    diff?: Record<string, string | number | boolean | null>;
  }
): Promise<string | null> {
  const { error } = await session.supabase.from("admin_audit_logs").insert({
    admin_user_id: session.user.id,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    summary: entry.summary,
    diff: entry.diff ?? null,
  });
  if (!error) return null;
  console.error("[admin/content] Audit log insert failed", {
    code: error.code,
    action: entry.action,
    entityType: entry.entityType,
  });
  return "The change was saved, but its audit record could not be written.";
}

export function revalidateContentViews(options?: {
  public?: boolean;
  profile?: boolean;
}): void {
  const includePublic = options?.public ?? true;
  if (includePublic) {
    revalidateTag("portfolio:published", { expire: 0 });
    revalidateTag("skills", { expire: 0 });
    revalidateTag("social-links", { expire: 0 });
    revalidateTag("profile", { expire: 0 });
    revalidateTag("education", { expire: 0 });
    revalidateTag("experience", { expire: 0 });
    revalidateTag("achievements", { expire: 0 });
    revalidateTag("currently-exploring", { expire: 0 });
    revalidateTag("resume", { expire: 0 });
    revalidatePath("/");
  }
  if (options?.profile || !options) revalidatePath("/admin/profile");
  revalidatePath("/admin");
  revalidatePath("/admin/skills");
  revalidatePath("/admin/social-links");
  revalidatePath("/admin/experience");
  revalidatePath("/admin/resume");
  revalidatePath("/preview");
}
