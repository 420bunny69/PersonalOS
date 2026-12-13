"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/auth/require-admin";
import { projectMediaRegistrationSchema, projectSchema } from "@/lib/validation/project";
import type { Tables } from "@/lib/supabase/types";

type Project = Tables<"projects">;

export type ProjectActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

const uuidSchema = z.string().uuid();

function databaseErrorMessage(
  error: { code?: string; message: string },
  operation: string
): string {
  console.error(`[admin/projects] ${operation} failed`, {
    code: error.code,
  });
  if (error.code === "23505") {
    return "That project slug is already in use.";
  }
  return `Could not ${operation}. Please try again.`;
}

function revalidateProjectViews(slug?: string): void {
  revalidateTag("portfolio:published", { expire: 0 });
  revalidateTag("projects", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath("/preview");
  revalidatePath("/projects/[slug]", "page");
  if (slug) revalidatePath(`/projects/${encodeURIComponent(slug)}`);
}

async function writeAudit(
  session: Awaited<ReturnType<typeof requireAdminAction>>,
  entry: {
    action: string;
    entityId: string;
    summary: string;
    diff?: Record<string, string | number | boolean | null>;
  }
): Promise<string | null> {
  const { error } = await session.supabase.from("admin_audit_logs").insert({
    admin_user_id: session.user.id,
    action: entry.action,
    entity_type: "projects",
    entity_id: entry.entityId,
    summary: entry.summary,
    diff: entry.diff ?? null,
  });
  if (error) {
    console.error("[admin/projects] Audit log insert failed", {
      code: error.code,
      action: entry.action,
    });
    return "The project change was saved, but its audit record could not be written.";
  }
  return null;
}

export async function saveProject(
  projectId: unknown,
  input: unknown
): Promise<ProjectActionResult<Pick<Project, "id" | "slug" | "status">>> {
  const session = await requireAdminAction();
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted project fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const project = parsed.data;
  if (projectId !== null && projectId !== undefined) {
    const parsedId = uuidSchema.safeParse(projectId);
    if (!parsedId.success) {
      return { success: false, error: "This project identifier is invalid." };
    }

    const { data: current, error: currentError } = await session.supabase
      .from("projects")
      .select("id, slug, status")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (currentError) {
      return {
        success: false,
        error: databaseErrorMessage(currentError, "load the project"),
      };
    }
    if (!current) {
      return { success: false, error: "This project no longer exists." };
    }

    const { data: updated, error } = await session.supabase
      .from("projects")
      .update(project)
      .eq("id", parsedId.data)
      .select("id, slug, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "save the project"),
      };
    }
    if (!updated) {
      return { success: false, error: "This project could not be updated." };
    }

    const auditError = await writeAudit(session, {
      action: "update_project",
      entityId: updated.id,
      summary: `Updated project "${project.title}".`,
      diff: { slug: updated.slug, status: updated.status },
    });
    revalidateProjectViews(updated.slug);
    if (auditError) return { success: false, error: auditError };
    return { success: true, data: updated };
  }

  const { data: lastProject, error: orderError } = await session.supabase
    .from("projects")
    .select("display_order")
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (orderError) {
    return {
      success: false,
      error: databaseErrorMessage(orderError, "load project order"),
    };
  }

  const { data: created, error } = await session.supabase
    .from("projects")
    .insert({
      ...project,
      display_order: (lastProject?.display_order ?? -1) + 1,
      status: "draft",
    })
    .select("id, slug, status")
    .single();
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "create the project"),
    };
  }

  const auditError = await writeAudit(session, {
    action: "create_project",
    entityId: created.id,
    summary: `Created draft project "${project.title}".`,
    diff: { slug: created.slug, status: created.status },
  });
  revalidateProjectViews(created.slug);
  if (auditError) return { success: false, error: auditError };
  return { success: true, data: created };
}

async function getProjectMedia(
  session: Awaited<ReturnType<typeof requireAdminAction>>,
  project: Pick<Project, "id" | "cover_media_id">
) {
  const { data: links, error: linksError } = await session.supabase
    .from("project_media")
    .select("media_asset_id")
    .eq("project_id", project.id);
  if (linksError) {
    return {
      assets: null,
      error: databaseErrorMessage(linksError, "load project images"),
    };
  }

  const assetIds = [
    ...new Set([
      ...(links ?? []).map(({ media_asset_id }) => media_asset_id),
      ...(project.cover_media_id ? [project.cover_media_id] : []),
    ]),
  ];
  if (assetIds.length === 0) return { assets: [], error: null };

  const { data: assets, error } = await session.supabase
    .from("media_assets")
    .select(
      "id, storage_bucket, storage_path, file_name, mime_type, size_bytes, is_public"
    )
    .in("id", assetIds);
  if (error) {
    return {
      assets: null,
      error: databaseErrorMessage(error, "load project images"),
    };
  }
  return { assets: assets ?? [], error: null };
}

async function removeStorageCopies(
  supabase: Awaited<ReturnType<typeof requireAdminAction>>["supabase"],
  bucket: "portfolio-public" | "portfolio-private",
  paths: string[]
): Promise<boolean> {
  if (paths.length === 0) return true;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (!error) return true;
  console.error("[admin/projects] Storage cleanup failed", {
    bucket,
    code: error.name,
  });
  return false;
}

export async function registerProjectMedia(
  input: unknown
): Promise<ProjectActionResult<{ id: string; storageBucket: string }>> {
  const session = await requireAdminAction();
  const parsed = projectMediaRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "The image details are invalid.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const media = parsed.data;

  const { data: project, error: projectError } = await session.supabase
    .from("projects")
    .select("id, status, cover_media_id, slug")
    .eq("id", media.projectId)
    .maybeSingle();
  if (projectError) {
    return {
      success: false,
      error: databaseErrorMessage(projectError, "load the project"),
    };
  }
  if (!project) {
    return { success: false, error: "The project no longer exists." };
  }

  const { error: objectError } = await session.supabase.storage
    .from("portfolio-private")
    .createSignedUrl(media.storagePath, 60);
  if (objectError) {
    return {
      success: false,
      error: "The uploaded image could not be found in private storage.",
    };
  }

  const { data: asset, error: assetError } = await session.supabase
    .from("media_assets")
    .insert({
      storage_bucket: "portfolio-private",
      storage_path: media.storagePath,
      file_name: media.fileName,
      mime_type: media.mimeType,
      size_bytes: media.sizeBytes,
      category: "project",
      alt_text: media.altText || null,
      is_public: false,
    })
    .select("id")
    .single();
  if (assetError) {
    return {
      success: false,
      error: databaseErrorMessage(assetError, "register the uploaded image"),
    };
  }

  const { error: galleryError } = await session.supabase
    .from("project_media")
    .insert({
      project_id: media.projectId,
      media_asset_id: asset.id,
      display_order: Date.now(),
      is_cover: media.isCover || !project.cover_media_id,
      alt_text: media.altText || null,
    });
  if (galleryError) {
    const { error: assetDeleteError } = await session.supabase
      .from("media_assets")
      .delete()
      .eq("id", asset.id);
    const objectRemoved = await removeStorageCopies(
      session.supabase,
      "portfolio-private",
      [media.storagePath]
    );
    if (assetDeleteError || !objectRemoved) {
      console.error("[admin/projects] Failed to roll back image registration", {
        assetDeleteCode: assetDeleteError?.code,
      });
    }
    return {
      success: false,
      error: databaseErrorMessage(galleryError, "attach the image to the project"),
    };
  }

  const chooseCover = media.isCover || !project.cover_media_id;
  if (chooseCover) {
    const { error: coverError } = await session.supabase
      .from("projects")
      .update({ cover_media_id: asset.id })
      .eq("id", media.projectId);
    if (coverError) {
      await session.supabase
        .from("project_media")
        .delete()
        .eq("project_id", media.projectId)
        .eq("media_asset_id", asset.id);
      await session.supabase.from("media_assets").delete().eq("id", asset.id);
      await removeStorageCopies(session.supabase, "portfolio-private", [
        media.storagePath,
      ]);
      return {
        success: false,
        error: databaseErrorMessage(coverError, "set the project cover image"),
      };
    }
  }

  let finalBucket: "portfolio-private" | "portfolio-public" =
    "portfolio-private";
  if (project.status === "published") {
    const { error: copyError } = await session.supabase.storage
      .from("portfolio-private")
      .copy(media.storagePath, media.storagePath, {
        destinationBucket: "portfolio-public",
      });
    if (copyError) {
      return {
        success: false,
        error: "The image is attached, but could not be published to public storage.",
      };
    }

    const { error: visibilityError } = await session.supabase
      .from("media_assets")
      .update({
        storage_bucket: "portfolio-public",
        is_public: true,
      })
      .eq("id", asset.id);
    if (visibilityError) {
      await removeStorageCopies(session.supabase, "portfolio-public", [
        media.storagePath,
      ]);
      return {
        success: false,
        error: databaseErrorMessage(visibilityError, "publish the project image"),
      };
    }
    finalBucket = "portfolio-public";
    await removeStorageCopies(session.supabase, "portfolio-private", [
      media.storagePath,
    ]);
  }

  const auditError = await writeAudit(session, {
    action: "add_project_media",
    entityId: media.projectId,
    summary: `Added image "${media.fileName}" to project.`,
    diff: { mediaAssetId: asset.id, storageBucket: finalBucket },
  });
  revalidateProjectViews(project.slug);
  if (auditError) return { success: false, error: auditError };
  return {
    success: true,
    data: { id: asset.id, storageBucket: finalBucket },
  };
}

async function transitionProject(
  projectId: unknown,
  targetStatus: "published" | "draft"
): Promise<ProjectActionResult<Pick<Project, "id" | "slug" | "status">>> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(projectId);
  if (!parsedId.success) {
    return { success: false, error: "This project identifier is invalid." };
  }

  const { data: project, error: projectError } = await session.supabase
    .from("projects")
    .select("*")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (projectError) {
    return {
      success: false,
      error: databaseErrorMessage(projectError, "load the project"),
    };
  }
  if (!project) return { success: false, error: "This project no longer exists." };
  if (project.status === targetStatus) {
    return {
      success: true,
      data: { id: project.id, slug: project.slug, status: project.status },
    };
  }

  const mediaResult = await getProjectMedia(session, project);
  if (!mediaResult.assets) {
    return { success: false, error: mediaResult.error ?? "Could not load images." };
  }
  const copyFrom =
    targetStatus === "published" ? "portfolio-private" : "portfolio-public";
  const copyTo =
    targetStatus === "published" ? "portfolio-public" : "portfolio-private";
  const assetsToCopy = mediaResult.assets.filter(
    (asset) => asset.storage_bucket === copyFrom
  );
  const copiedPaths: string[] = [];

  for (const asset of assetsToCopy) {
    const { error } = await session.supabase.storage
      .from(copyFrom)
      .copy(asset.storage_path, asset.storage_path, {
        destinationBucket: copyTo,
      });
    if (error) {
      await removeStorageCopies(session.supabase, copyTo, copiedPaths);
      return {
        success: false,
        error: `Could not prepare image "${asset.file_name}" for ${targetStatus === "published" ? "publishing" : "private storage"}.`,
      };
    }
    copiedPaths.push(asset.storage_path);
  }

  const { data: updated, error: statusError } = await session.supabase
    .from("projects")
    .update({
      status: targetStatus,
      published_at:
        targetStatus === "published"
          ? (project.published_at ?? new Date().toISOString())
          : null,
    })
    .eq("id", project.id)
    .select("id, slug, status")
    .single();
  if (statusError) {
    const copiesRemoved = await removeStorageCopies(
      session.supabase,
      copyTo,
      copiedPaths
    );
    return {
      success: false,
      error: copiesRemoved
        ? databaseErrorMessage(statusError, targetStatus === "published" ? "publish the project" : "unpublish the project")
        : "The project status was not changed, but image cleanup failed. Contact the administrator before retrying.",
    };
  }

  const metadataErrors: string[] = [];
  for (const asset of assetsToCopy) {
    const { error } = await session.supabase
      .from("media_assets")
      .update({
        storage_bucket: copyTo,
        is_public: targetStatus === "published",
      })
      .eq("id", asset.id);
    if (error) metadataErrors.push(asset.id);
  }

  if (metadataErrors.length > 0) {
    for (const asset of assetsToCopy) {
      await session.supabase
        .from("media_assets")
        .update({
          storage_bucket: asset.storage_bucket,
          is_public: asset.is_public,
        })
        .eq("id", asset.id);
    }
    const { error: rollbackError } = await session.supabase
      .from("projects")
      .update({
        status: project.status,
        published_at: project.published_at,
      })
      .eq("id", project.id);
    const copiesRemoved = await removeStorageCopies(
      session.supabase,
      copyTo,
      copiedPaths
    );
    revalidateProjectViews(project.slug);
    return {
      success: false,
      error:
        rollbackError || !copiesRemoved
          ? "The status change could not be completed and automatic cleanup was incomplete. Contact the administrator."
          : "The project status change could not update all image records; the change was rolled back.",
    };
  }

  const auditError = await writeAudit(session, {
    action: targetStatus === "published" ? "publish_project" : "unpublish_project",
    entityId: project.id,
    summary: `${targetStatus === "published" ? "Published" : "Unpublished"} project "${project.title}".`,
    diff: { previousStatus: project.status, status: targetStatus },
  });

  const oldCopiesRemoved =
    copiedPaths.length === 0 ||
    (await removeStorageCopies(session.supabase, copyFrom, copiedPaths));
  revalidateProjectViews(project.slug);

  if (auditError) {
    return {
      success: false,
      error: oldCopiesRemoved
        ? auditError
        : `${auditError} The old image copies also need cleanup.`,
    };
  }
  if (!oldCopiesRemoved) {
    return {
      success: true,
      data: updated,
      warning: `Project ${targetStatus}, but old image copies could not be removed.`,
    };
  }
  return { success: true, data: updated };
}

export async function publishProject(
  projectId: unknown
): Promise<ProjectActionResult<Pick<Project, "id" | "slug" | "status">>> {
  return transitionProject(projectId, "published");
}

export async function unpublishProject(
  projectId: unknown
): Promise<ProjectActionResult<Pick<Project, "id" | "slug" | "status">>> {
  return transitionProject(projectId, "draft");
}

export async function reorderProject(
  projectId: unknown,
  direction: unknown
): Promise<ProjectActionResult> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(projectId);
  const parsedDirection = z.enum(["up", "down"]).safeParse(direction);
  if (!parsedId.success || !parsedDirection.success) {
    return { success: false, error: "The requested project order is invalid." };
  }

  const { data: current, error: currentError } = await session.supabase
    .from("projects")
    .select("id, title, display_order, status")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (currentError) {
    return {
      success: false,
      error: databaseErrorMessage(currentError, "load project order"),
    };
  }
  if (!current) return { success: false, error: "This project no longer exists." };

  const neighborQuery = session.supabase
    .from("projects")
    .select("id, display_order")
    .order("display_order", { ascending: parsedDirection.data === "down" });
  const { data: neighbor, error: neighborError } =
    parsedDirection.data === "up"
      ? await neighborQuery
          .lt("display_order", current.display_order)
          .order("display_order", { ascending: false })
          .limit(1)
          .maybeSingle()
      : await neighborQuery
          .gt("display_order", current.display_order)
          .order("display_order", { ascending: true })
          .limit(1)
          .maybeSingle();
  if (neighborError) {
    return {
      success: false,
      error: databaseErrorMessage(neighborError, "load project order"),
    };
  }
  if (!neighbor) return { success: true, data: undefined };

  const temporaryOrder =
    Math.min(current.display_order, neighbor.display_order) - 1;
  const first = await session.supabase
    .from("projects")
    .update({ display_order: temporaryOrder })
    .eq("id", current.id);
  if (first.error) {
    return {
      success: false,
      error: databaseErrorMessage(first.error, "reorder the project"),
    };
  }

  const second = await session.supabase
    .from("projects")
    .update({ display_order: current.display_order })
    .eq("id", neighbor.id);
  if (second.error) {
    const rollback = await session.supabase
      .from("projects")
      .update({ display_order: current.display_order })
      .eq("id", current.id);
    return {
      success: false,
      error: rollback.error
        ? "Project order could not be saved or restored. Review the project order before retrying."
        : databaseErrorMessage(second.error, "reorder the project"),
    };
  }

  const third = await session.supabase
    .from("projects")
    .update({ display_order: neighbor.display_order })
    .eq("id", current.id);
  if (third.error) {
    console.error("[admin/projects] Final reorder write failed", {
      code: third.error.code,
    });
    return {
      success: false,
      error: "The project order could not be completed. Refresh and review the list.",
    };
  }

  const auditError = await writeAudit(session, {
    action: "reorder_project",
    entityId: current.id,
    summary: `Reordered project "${current.title}".`,
    diff: { previousOrder: current.display_order, newOrder: neighbor.display_order },
  });
  revalidateProjectViews();
  if (auditError) return { success: false, error: auditError };
  return { success: true, data: undefined };
}

export async function deleteProject(
  projectId: unknown
): Promise<ProjectActionResult> {
  const session = await requireAdminAction();
  const parsedId = uuidSchema.safeParse(projectId);
  if (!parsedId.success) {
    return { success: false, error: "This project identifier is invalid." };
  }

  const { data: project, error: projectError } = await session.supabase
    .from("projects")
    .select("id, title, slug, cover_media_id")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (projectError) {
    return {
      success: false,
      error: databaseErrorMessage(projectError, "load the project"),
    };
  }
  if (!project) return { success: false, error: "This project no longer exists." };

  const mediaResult = await getProjectMedia(session, project);
  if (!mediaResult.assets) {
    return { success: false, error: mediaResult.error ?? "Could not load images." };
  }

  const { error: deleteError } = await session.supabase
    .from("projects")
    .delete()
    .eq("id", project.id);
  if (deleteError) {
    return {
      success: false,
      error: databaseErrorMessage(deleteError, "delete the project"),
    };
  }

  const mediaIds = mediaResult.assets.map(({ id }) => id);
  const [{ data: remainingCoverRefs, error: coverRefsError }, { data: remainingGalleryRefs, error: galleryRefsError }] =
    mediaIds.length === 0
      ? [
          { data: [], error: null },
          { data: [], error: null },
        ]
      : await Promise.all([
          session.supabase
            .from("projects")
            .select("cover_media_id")
            .in("cover_media_id", mediaIds),
          session.supabase
            .from("project_media")
            .select("media_asset_id")
            .in("media_asset_id", mediaIds),
        ]);
  if (coverRefsError || galleryRefsError) {
    console.error("[admin/projects] Could not verify image references", {
      coverRefsCode: coverRefsError?.code,
      galleryRefsCode: galleryRefsError?.code,
    });
    revalidateProjectViews(project.slug);
    return {
      success: false,
      error: "The project was deleted, but image references could not be checked for cleanup.",
    };
  }

  const referencedIds = new Set([
    ...(remainingCoverRefs ?? []).map(({ cover_media_id }) => cover_media_id),
    ...(remainingGalleryRefs ?? []).map(({ media_asset_id }) => media_asset_id),
  ]);
  const orphanedAssets = mediaResult.assets.filter(
    ({ id }) => !referencedIds.has(id)
  );
  const cleanupFailures: string[] = [];
  for (const bucket of ["portfolio-private", "portfolio-public"] as const) {
    const paths = orphanedAssets
      .filter((asset) => asset.storage_bucket === bucket)
      .map(({ storage_path }) => storage_path);
    if (!(await removeStorageCopies(session.supabase, bucket, paths))) {
      cleanupFailures.push(bucket);
    }
  }

  if (cleanupFailures.length > 0) {
    revalidateProjectViews(project.slug);
    return {
      success: false,
      error: `Project deleted, but image cleanup failed for ${cleanupFailures.join(" and ")} storage. Contact the administrator.`,
    };
  }

  if (orphanedAssets.length > 0) {
    const { error } = await session.supabase
      .from("media_assets")
      .delete()
      .in(
        "id",
        orphanedAssets.map(({ id }) => id)
      );
    if (error) {
      revalidateProjectViews(project.slug);
      return {
        success: false,
        error: `Project deleted, but image metadata cleanup failed: ${error.message}`,
      };
    }
  }

  const auditError = await writeAudit(session, {
    action: "delete_project",
    entityId: project.id,
    summary: `Deleted project "${project.title}".`,
  });
  revalidateProjectViews(project.slug);
  if (auditError) return { success: false, error: auditError };
  return { success: true, data: undefined };
}

export async function removeProjectMedia(
  projectId: unknown,
  mediaAssetId: unknown
): Promise<ProjectActionResult> {
  const session = await requireAdminAction();
  const parsedProjectId = uuidSchema.safeParse(projectId);
  const parsedMediaAssetId = uuidSchema.safeParse(mediaAssetId);
  if (!parsedProjectId.success || !parsedMediaAssetId.success) {
    return { success: false, error: "The image reference is invalid." };
  }

  const { data: project, error: projectError } = await session.supabase
    .from("projects")
    .select("id, slug, cover_media_id")
    .eq("id", parsedProjectId.data)
    .maybeSingle();
  if (projectError) {
    return {
      success: false,
      error: databaseErrorMessage(projectError, "load the project"),
    };
  }
  if (!project) return { success: false, error: "The project no longer exists." };

  const { error: linkDeleteError } = await session.supabase
    .from("project_media")
    .delete()
    .eq("project_id", project.id)
    .eq("media_asset_id", parsedMediaAssetId.data);
  if (linkDeleteError) {
    return {
      success: false,
      error: databaseErrorMessage(linkDeleteError, "remove the project image"),
    };
  }

  if (project.cover_media_id === parsedMediaAssetId.data) {
    const { data: nextCover } = await session.supabase
      .from("project_media")
      .select("media_asset_id")
      .eq("project_id", project.id)
      .order("display_order", { ascending: true })
      .limit(1)
      .maybeSingle();
    const { error: updateCoverError } = await session.supabase
      .from("projects")
      .update({ cover_media_id: nextCover?.media_asset_id ?? null })
      .eq("id", project.id);
    if (updateCoverError) {
      return {
        success: false,
        error: databaseErrorMessage(updateCoverError, "update the project cover"),
      };
    }
  }

  const [
    { data: coverRefs, error: coverRefsError },
    { data: galleryRefs, error: galleryRefsError },
    { data: asset, error: assetError },
  ] = await Promise.all([
    session.supabase
      .from("projects")
      .select("id")
      .eq("cover_media_id", parsedMediaAssetId.data),
    session.supabase
      .from("project_media")
      .select("project_id")
      .eq("media_asset_id", parsedMediaAssetId.data),
    session.supabase
      .from("media_assets")
      .select("id, storage_bucket, storage_path")
      .eq("id", parsedMediaAssetId.data)
      .maybeSingle(),
  ]);
  if (coverRefsError || galleryRefsError || assetError) {
    revalidateProjectViews(project.slug);
    return {
      success: false,
      error: "The image was detached, but its remaining references could not be checked.",
    };
  }

  if (
    asset &&
    (coverRefs?.length ?? 0) === 0 &&
    (galleryRefs?.length ?? 0) === 0
  ) {
    const { error: storageError } = await session.supabase.storage
      .from(asset.storage_bucket)
      .remove([asset.storage_path]);
    if (storageError) {
      revalidateProjectViews(project.slug);
      return {
        success: false,
        error: "The image was detached, but its storage object could not be removed.",
      };
    }
    const { error: metadataError } = await session.supabase
      .from("media_assets")
      .delete()
      .eq("id", asset.id);
    if (metadataError) {
      revalidateProjectViews(project.slug);
      return {
        success: false,
        error: "The image file was removed, but its metadata could not be cleaned up.",
      };
    }
  }

  const auditError = await writeAudit(session, {
    action: "remove_project_media",
    entityId: project.id,
    summary: "Removed an image from a project.",
    diff: { mediaAssetId: parsedMediaAssetId.data },
  });
  revalidateProjectViews(project.slug);
  if (auditError) return { success: false, error: auditError };
  return { success: true, data: undefined };
}

export async function setProjectCover(
  projectId: unknown,
  mediaAssetId: unknown
): Promise<ProjectActionResult> {
  const session = await requireAdminAction();
  const parsedProjectId = uuidSchema.safeParse(projectId);
  const parsedMediaAssetId = uuidSchema.safeParse(mediaAssetId);
  if (!parsedProjectId.success || !parsedMediaAssetId.success) {
    return { success: false, error: "The cover image selection is invalid." };
  }

  const { data: link, error: linkError } = await session.supabase
    .from("project_media")
    .select("id")
    .eq("project_id", parsedProjectId.data)
    .eq("media_asset_id", parsedMediaAssetId.data)
    .maybeSingle();
  if (linkError) {
    return {
      success: false,
      error: databaseErrorMessage(linkError, "load the project image"),
    };
  }
  if (!link) return { success: false, error: "That image is not attached to this project." };

  const { data: project, error: projectError } = await session.supabase
    .from("projects")
    .select("slug")
    .eq("id", parsedProjectId.data)
    .maybeSingle();
  if (projectError || !project) {
    return {
      success: false,
      error: projectError
        ? databaseErrorMessage(projectError, "load the project")
        : "The project no longer exists.",
    };
  }

  const { error } = await session.supabase
    .from("projects")
    .update({ cover_media_id: parsedMediaAssetId.data })
    .eq("id", parsedProjectId.data);
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "set the project cover"),
    };
  }

  const auditError = await writeAudit(session, {
    action: "set_project_cover",
    entityId: parsedProjectId.data,
    summary: "Changed the project cover image.",
    diff: { mediaAssetId: parsedMediaAssetId.data },
  });
  revalidateProjectViews(project.slug);
  if (auditError) return { success: false, error: auditError };
  return { success: true, data: undefined };
}
