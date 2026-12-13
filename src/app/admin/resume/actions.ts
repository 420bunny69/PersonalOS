"use server";

import {
  revalidateContentViews,
  writeContentAudit,
} from "@/lib/admin/content-action-helpers";
import { requireAdminAction } from "@/lib/auth/require-admin";
import {
  resumeUploadSchema,
} from "@/lib/validation/admin-experience";
import { validateUploadFile } from "@/lib/security/upload";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type ResumeActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
      safeToDeleteUpload?: boolean;
    };
type AdminSession = Awaited<ReturnType<typeof requireAdminAction>>;

const uuidSchema = z.string().uuid();
const statusSchema = z.enum(["draft", "published", "archived"]);

function databaseErrorMessage(
  error: { code?: string; message: string },
  operation: string
): string {
  console.error(`[admin/resume] ${operation} failed`, {
    code: error.code,
  });
  return `Could not ${operation}. Please try again.`;
}

function revalidateResumeViews(): void {
  revalidateContentViews();
  revalidatePath("/");
  revalidatePath("/admin/resume");
  revalidatePath("/api/resume/download");
}

async function writeResumeAudit(
  session: AdminSession,
  id: string,
  action: string,
  summary: string,
  diff?: Record<string, string | number | boolean | null>
): Promise<string | null> {
  return writeContentAudit(session, {
    action,
    entityType: "resume_assets",
    entityId: id,
    summary,
    diff,
  });
}

async function removePrivateObject(
  session: AdminSession,
  path: string
): Promise<boolean> {
  const { error } = await session.supabase.storage
    .from("portfolio-private")
    .remove([path]);
  if (!error) return true;
  console.error("[admin/resume] Storage cleanup failed", {
    code: error.name,
  });
  return false;
}

export async function registerResumeUpload(
  input: unknown
): Promise<ResumeActionResult<{ id: string; status: string }>> {
  const session = await requireAdminAction();
  const parsed = resumeUploadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the resume details and choose a PDF no larger than 5 MB.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      safeToDeleteUpload: true,
    };
  }
  const resume = parsed.data;
  const uploadValidation = validateUploadFile({
    type: resume.mimeType,
    size: resume.sizeBytes,
    name: resume.fileName,
  });
  if (!uploadValidation.valid || resume.mimeType !== "application/pdf") {
    return {
      success: false,
      error: uploadValidation.error || "Only PDF resumes are allowed.",
      safeToDeleteUpload: true,
    };
  }

  const { error: objectError } = await session.supabase.storage
    .from("portfolio-private")
    .createSignedUrl(resume.storagePath, 60);
  if (objectError) {
    return {
      success: false,
      error: "The uploaded resume could not be found in private storage.",
      safeToDeleteUpload: true,
    };
  }

  const { data: asset, error: assetError } = await session.supabase
    .from("media_assets")
    .insert({
      storage_bucket: "portfolio-private",
      storage_path: resume.storagePath,
      file_name: resume.fileName,
      mime_type: resume.mimeType,
      size_bytes: resume.sizeBytes,
      category: "resume",
      is_public: false,
    })
    .select("id")
    .single();
  if (assetError) {
    const cleaned = await removePrivateObject(session, resume.storagePath);
    return {
      success: false,
      error: cleaned
        ? databaseErrorMessage(assetError, "register the resume file")
        : "The resume file could not be registered, and its unused upload could not be removed.",
      safeToDeleteUpload: cleaned,
    };
  }

  const { data, error } = await session.supabase
    .from("resume_assets")
    .insert({
      title: resume.title,
      version_label: resume.version_label,
      media_asset_id: asset.id,
      is_active: false,
      status: "draft",
    })
    .select("id, status")
    .single();
  if (error) {
    const { error: assetDeleteError } = await session.supabase
      .from("media_assets")
      .delete()
      .eq("id", asset.id);
    const objectRemoved = await removePrivateObject(session, resume.storagePath);
    const cleaned = !assetDeleteError && objectRemoved;
    if (!cleaned) {
      console.error("[admin/resume] Resume registration rollback failed", {
        assetCode: assetDeleteError?.code,
      });
    }
    return {
      success: false,
      error: cleaned
        ? databaseErrorMessage(error, "create the resume version")
        : "The resume version could not be created, and automatic cleanup was incomplete. Refresh to check the record.",
      safeToDeleteUpload: cleaned,
    };
  }

  const auditError = await writeResumeAudit(
    session,
    data.id,
    "upload_resume",
    `Uploaded draft resume "${resume.title}" (${resume.version_label}).`,
    { status: data.status }
  );
  revalidateResumeViews();
  return {
    success: true,
    data,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function setResumeStatus(
  resumeId: unknown,
  status: unknown
): Promise<ResumeActionResult> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(resumeId);
  const parsedStatus = statusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { success: false, error: "The requested resume status change is invalid." };
  }

  const { data: current, error: loadError } = await session.supabase
    .from("resume_assets")
    .select("id, title, version_label, status, is_active")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: databaseErrorMessage(loadError, "load the resume version"),
    };
  }
  if (!current) return { success: false, error: "This resume version no longer exists." };

  const statusChanged = current.status !== parsedStatus.data;
  const clearActive = parsedStatus.data !== "published" || statusChanged;
  if (!statusChanged && (!current.is_active || !clearActive)) {
    return { success: true, data: undefined };
  }

  const { error } = await session.supabase
    .from("resume_assets")
    .update({
      status: parsedStatus.data,
      ...(clearActive ? { is_active: false } : {}),
    })
    .eq("id", current.id);
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "change the resume status"),
    };
  }

  const action =
    parsedStatus.data === "published"
      ? "publish_resume"
      : parsedStatus.data === "draft"
        ? "unpublish_resume"
        : "archive_resume";
  const auditError = await writeResumeAudit(
    session,
    current.id,
    action,
    `${parsedStatus.data === "published" ? "Published" : parsedStatus.data === "draft" ? "Unpublished" : "Archived"} resume "${current.title}" (${current.version_label}).`,
    {
      previousStatus: current.status,
      status: parsedStatus.data,
      ...(clearActive && current.is_active ? { isActive: false } : {}),
    }
  );
  revalidateResumeViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function setActiveResume(
  resumeId: unknown
): Promise<ResumeActionResult> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(resumeId);
  if (!parsedId.success) {
    return { success: false, error: "This resume identifier is invalid." };
  }

  const { data: resume, error: loadError } = await session.supabase
    .from("resume_assets")
    .select("id, title, version_label, status, is_active")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: databaseErrorMessage(loadError, "load the resume version"),
    };
  }
  if (!resume) return { success: false, error: "This resume version no longer exists." };
  if (resume.status !== "published") {
    return {
      success: false,
      error: "Publish this resume before making it active.",
    };
  }
  const { error } = await session.supabase.rpc("set_active_resume", {
    p_id: resume.id,
  });
  if (error) {
    console.error("[admin/resume] Resume activation RPC failed", {
      code: error.code,
    });
    if (error.code === "PGRST202") {
      return {
        success: false,
        error: "Resume activation is unavailable until the approved database migration is applied.",
      };
    }
    if (error.code === "23505") {
      return {
        success: false,
        error: "Another resume was activated concurrently. Refresh and try again.",
      };
    }
    if (error.code === "P0002") {
      return {
        success: false,
        error: "Only a published resume can be made active.",
      };
    }
    return {
      success: false,
      error: "The resume could not be activated. Refresh and try again.",
    };
  }

  const auditError = await writeResumeAudit(
    session,
    resume.id,
    "activate_resume",
    `Made resume "${resume.title}" (${resume.version_label}) active.`,
    { isActive: true }
  );
  revalidateResumeViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}
