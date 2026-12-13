"use server";

import {
  revalidateContentViews,
  writeContentAudit,
} from "@/lib/admin/content-action-helpers";
import { requireAdminAction } from "@/lib/auth/require-admin";
import { achievementCertificateRegistrationSchema } from "@/lib/validation/admin-experience";
import { z } from "zod";

type StorageBucket = "portfolio-public" | "portfolio-private";
type CertificateActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      safeToDeleteUpload?: boolean;
    };
type AdminSession = Awaited<ReturnType<typeof requireAdminAction>>;

const uuidSchema = z.string().uuid();
const storageBucketSchema = z.enum(["portfolio-public", "portfolio-private"]);

function revalidateAchievementViews(): void {
  revalidateContentViews();
}

function databaseErrorMessage(
  error: { code?: string; message: string },
  operation: string
): string {
  console.error(`[admin/experience] ${operation} failed`, {
    code: error.code,
  });
  return `Could not ${operation}. Please try again.`;
}

async function removeStorageObject(
  session: AdminSession,
  bucket: StorageBucket,
  path: string
): Promise<boolean> {
  const { error } = await session.supabase.storage.from(bucket).remove([path]);
  if (!error) return true;
  console.error("[admin/experience] Certificate storage cleanup failed", {
    bucket,
    code: error.name,
  });
  return false;
}

async function writeAudit(
  session: AdminSession,
  achievementId: string,
  action: string,
  summary: string
): Promise<string | null> {
  return writeContentAudit(session, {
    action,
    entityType: "achievements",
    entityId: achievementId,
    summary,
  });
}

export async function registerAchievementCertificate(
  input: unknown
): Promise<CertificateActionResult<{ id: string }>> {
  const session = await requireAdminAction();
  const parsed = achievementCertificateRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "The certificate image details are invalid.",
      safeToDeleteUpload: true,
    };
  }
  const certificate = parsed.data;

  const { data: achievement, error: achievementError } = await session.supabase
    .from("achievements")
    .select("id, title, status, certificate_media_id")
    .eq("id", certificate.achievementId)
    .maybeSingle();
  if (achievementError) {
    return {
      success: false,
      error: databaseErrorMessage(achievementError, "load the achievement"),
      safeToDeleteUpload: true,
    };
  }
  if (!achievement) {
    return {
      success: false,
      error: "This achievement no longer exists.",
      safeToDeleteUpload: true,
    };
  }
  if (achievement.certificate_media_id) {
    return {
      success: false,
      error: "Remove the existing certificate image before uploading another.",
      safeToDeleteUpload: true,
    };
  }

  const { error: objectError } = await session.supabase.storage
    .from("portfolio-private")
    .createSignedUrl(certificate.storagePath, 60);
  if (objectError) {
    return {
      success: false,
      error: "The uploaded certificate image could not be found in private storage.",
      safeToDeleteUpload: true,
    };
  }

  const targetBucket: StorageBucket =
    achievement.status === "published"
      ? "portfolio-public"
      : "portfolio-private";
  if (targetBucket === "portfolio-public") {
    const { error } = await session.supabase.storage
      .from("portfolio-private")
      .copy(certificate.storagePath, certificate.storagePath, {
        destinationBucket: "portfolio-public",
      });
    if (error) {
      const clean = await removeStorageObject(
        session,
        "portfolio-public",
        certificate.storagePath
      );
      return {
        success: false,
        error: clean
          ? "The certificate image could not be copied to public storage."
          : "The certificate image could not be copied, and an unused public copy could not be removed.",
        safeToDeleteUpload: clean,
      };
    }
  }

  const { data: asset, error: assetError } = await session.supabase
    .from("media_assets")
    .insert({
      storage_bucket: targetBucket,
      storage_path: certificate.storagePath,
      file_name: certificate.fileName,
      mime_type: certificate.mimeType,
      size_bytes: certificate.sizeBytes,
      category: "certificate",
      alt_text: certificate.altText || null,
      is_public: targetBucket === "portfolio-public",
    })
    .select("id")
    .single();
  if (assetError) {
    const publicCopyRemoved =
      targetBucket !== "portfolio-public" ||
      (await removeStorageObject(
        session,
        "portfolio-public",
        certificate.storagePath
      ));
    return {
      success: false,
      error: publicCopyRemoved
        ? databaseErrorMessage(assetError, "register the certificate image")
        : "The certificate image could not be registered, and its unused public copy could not be removed.",
      safeToDeleteUpload: publicCopyRemoved,
    };
  }

  const { data: linkedAchievement, error: linkError } = await session.supabase
    .from("achievements")
    .update({ certificate_media_id: asset.id })
    .eq("id", achievement.id)
    .is("certificate_media_id", null)
    .select("id")
    .maybeSingle();
  if (linkError || !linkedAchievement) {
    const { error: assetDeleteError } = await session.supabase
      .from("media_assets")
      .delete()
      .eq("id", asset.id);
    const publicCopyRemoved =
      targetBucket !== "portfolio-public" ||
      (await removeStorageObject(
        session,
        "portfolio-public",
        certificate.storagePath
      ));
    const cleaned = !assetDeleteError && publicCopyRemoved;
    if (!cleaned) {
      console.error("[admin/experience] Certificate registration rollback failed", {
        assetCode: assetDeleteError?.code,
        achievementId: achievement.id,
      });
    }
    return {
      success: false,
      error: cleaned
        ? linkError
          ? databaseErrorMessage(linkError, "attach the certificate image")
          : "A certificate image was attached to this achievement while the upload was processing."
        : "The certificate image could not be attached, and automatic cleanup was incomplete. Refresh to check the record.",
      safeToDeleteUpload: cleaned,
    };
  }

  const auditError = await writeAudit(
    session,
    achievement.id,
    "attach_certificate",
    `Attached a certificate image to "${achievement.title}".`
  );
  const privateCopyRemoved =
    targetBucket !== "portfolio-public" ||
    (await removeStorageObject(
      session,
      "portfolio-private",
      certificate.storagePath
    ));
  revalidateAchievementViews();
  const warnings = [
    auditError,
    !privateCopyRemoved
      ? "The certificate is published, but its old private copy could not be removed."
      : null,
  ].filter((warning): warning is string => Boolean(warning));
  return {
    success: true,
    data: { id: asset.id },
    ...(warnings.length > 0 ? { warning: warnings.join(" ") } : {}),
  };
}

export async function removeAchievementCertificate(
  achievementId: unknown
): Promise<CertificateActionResult> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(achievementId);
  if (!parsedId.success) {
    return { success: false, error: "This achievement identifier is invalid." };
  }

  const { data: achievement, error: achievementError } = await session.supabase
    .from("achievements")
    .select("id, title, certificate_media_id")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (achievementError) {
    return {
      success: false,
      error: databaseErrorMessage(achievementError, "load the achievement"),
    };
  }
  if (!achievement) {
    return { success: false, error: "This achievement no longer exists." };
  }
  if (!achievement.certificate_media_id) {
    return { success: true, data: undefined };
  }

  const { data: asset, error: assetError } = await session.supabase
    .from("media_assets")
    .select("id, storage_bucket, storage_path, is_public")
    .eq("id", achievement.certificate_media_id)
    .maybeSingle();
  if (assetError) {
    return {
      success: false,
      error: databaseErrorMessage(assetError, "load the certificate image"),
    };
  }
  if (!asset) {
    return {
      success: false,
      error: "The linked certificate image could not be found.",
    };
  }

  const bucketResult = storageBucketSchema.safeParse(asset.storage_bucket);
  if (!bucketResult.success) {
    return {
      success: false,
      error: "The certificate image uses an unsupported storage location.",
    };
  }
  const bucket = bucketResult.data;

  const { data: otherReference, error: referenceError } = await session.supabase
    .from("achievements")
    .select("id")
    .eq("certificate_media_id", asset.id)
    .neq("id", achievement.id)
    .limit(1)
    .maybeSingle();
  if (referenceError) {
    return {
      success: false,
      error: databaseErrorMessage(referenceError, "check certificate image references"),
    };
  }
  if (otherReference) {
    const { error } = await session.supabase
      .from("achievements")
      .update({ certificate_media_id: null })
      .eq("id", achievement.id);
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "remove the certificate image"),
      };
    }
    const auditError = await writeAudit(
      session,
      achievement.id,
      "detach_certificate",
      `Removed a shared certificate image from "${achievement.title}".`
    );
    revalidateAchievementViews();
    return {
      success: true,
      data: undefined,
      ...(auditError ? { warning: auditError } : {}),
    };
  }

  const privateBucket: StorageBucket = "portfolio-private";
  if (bucket === "portfolio-public") {
    const { error: copyError } = await session.supabase.storage
      .from(bucket)
      .copy(asset.storage_path, asset.storage_path, {
        destinationBucket: privateBucket,
      });
    if (copyError) {
      return {
        success: false,
        error: "The certificate image could not be moved to private storage.",
      };
    }
    const publicCopyRemoved = await removeStorageObject(
      session,
      "portfolio-public",
      asset.storage_path
    );
    if (!publicCopyRemoved) {
      const privateCopyRemoved = await removeStorageObject(
        session,
        "portfolio-private",
        asset.storage_path
      );
      return {
        success: false,
        error: privateCopyRemoved
          ? "The public certificate copy could not be removed; the image was left attached."
          : "The public certificate copy could not be removed, and rollback of its private copy failed. Contact the administrator.",
      };
    }
  }

  const { error: detachError } = await session.supabase
    .from("achievements")
    .update({ certificate_media_id: null })
    .eq("id", achievement.id);
  if (detachError) {
    if (bucket === "portfolio-public") {
      const { error: restoreError } = await session.supabase.storage
        .from("portfolio-private")
        .copy(asset.storage_path, asset.storage_path, {
          destinationBucket: "portfolio-public",
        });
      if (restoreError) {
        console.error("[admin/experience] Public certificate restore failed", {
          code: restoreError.name,
          achievementId: achievement.id,
        });
        return {
          success: false,
          error: "The certificate could not be detached, and its public copy could not be restored. Contact the administrator.",
        };
      }
      await removeStorageObject(session, "portfolio-private", asset.storage_path);
    }
    return {
      success: false,
      error: databaseErrorMessage(detachError, "remove the certificate image"),
    };
  }

  if (bucket === "portfolio-public" || asset.is_public) {
    const { error } = await session.supabase
      .from("media_assets")
      .update({ storage_bucket: "portfolio-private", is_public: false })
      .eq("id", asset.id);
    if (error) {
      const { error: relinkError } = await session.supabase
        .from("achievements")
        .update({ certificate_media_id: asset.id })
        .eq("id", achievement.id);
      const { error: restoreError } = await session.supabase.storage
        .from("portfolio-private")
        .copy(asset.storage_path, asset.storage_path, {
          destinationBucket: "portfolio-public",
        });
      const privateCopyRemoved = await removeStorageObject(
        session,
        "portfolio-private",
        asset.storage_path
      );
      if (relinkError || restoreError || !privateCopyRemoved) {
        console.error("[admin/experience] Certificate detach rollback failed", {
          relinkCode: relinkError?.code,
          restoreCode: restoreError?.name,
          achievementId: achievement.id,
        });
        return {
          success: false,
          error: "The certificate could not be detached, and automatic rollback was incomplete. Contact the administrator.",
        };
      }
      return {
        success: false,
        error: databaseErrorMessage(error, "update certificate visibility"),
      };
    }
  }

  const storageRemoved = await removeStorageObject(
    session,
    "portfolio-private",
    asset.storage_path
  );
  if (!storageRemoved) {
    const auditError = await writeAudit(
      session,
      achievement.id,
      "detach_certificate",
      `Removed a certificate image from "${achievement.title}".`
    );
    revalidateAchievementViews();
    return {
      success: true,
      data: undefined,
      warning: [
        "The image was detached, but its private storage object could not be removed.",
        auditError,
      ]
        .filter((warning): warning is string => Boolean(warning))
        .join(" "),
    };
  }

  const { error: deleteError } = await session.supabase
    .from("media_assets")
    .delete()
    .eq("id", asset.id);
  const auditError = await writeAudit(
    session,
    achievement.id,
    "detach_certificate",
    `Removed a certificate image from "${achievement.title}".`
  );
  revalidateAchievementViews();
  const warnings = [
    deleteError ? databaseErrorMessage(deleteError, "remove certificate metadata") : null,
    auditError,
  ].filter((warning): warning is string => Boolean(warning));
  return {
    success: true,
    data: undefined,
    ...(warnings.length > 0 ? { warning: warnings.join(" ") } : {}),
  };
}
