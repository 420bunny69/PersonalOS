"use server";

import { revalidateContentViews, writeContentAudit } from "@/lib/admin/content-action-helpers";
import { requireAdminAction } from "@/lib/auth/require-admin";
import {
  achievementSchema,
  currentlyExploringSchema,
  educationSchema,
  experienceSchema,
} from "@/lib/validation/admin-experience";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type ContentTable =
  | "education"
  | "experience"
  | "achievements"
  | "currently_exploring";
type ContentStatus = "draft" | "published" | "archived";
type ContentActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };
type AdminSession = Awaited<ReturnType<typeof requireAdminAction>>;

const uuidSchema = z.string().uuid();
const contentTableSchema = z.enum([
  "education",
  "experience",
  "achievements",
  "currently_exploring",
]);
const statusSchema = z.enum(["draft", "published", "archived"]);
const directionSchema = z.enum(["up", "down"]);
const storageBucketSchema = z.enum(["portfolio-public", "portfolio-private"]);

function databaseErrorMessage(
  error: { code?: string; message: string },
  operation: string
): string {
  console.error(`[admin/experience] ${operation} failed`, {
    code: error.code,
  });
  return `Could not ${operation}. Please try again.`;
}

function revalidateExperienceViews(): void {
  revalidateContentViews();
  revalidatePath("/admin/experience");
}

async function writeAudit(
  session: AdminSession,
  table: ContentTable,
  action: string,
  id: string,
  summary: string,
  diff?: Record<string, string | number | boolean | null>
): Promise<string | null> {
  return writeContentAudit(session, {
    action,
    entityType: table,
    entityId: id,
    summary,
    diff,
  });
}

async function latestDisplayOrder(
  session: AdminSession,
  table: ContentTable
): Promise<{ displayOrder: number | null; error: string | null }> {
  const { data, error } = await session.supabase
    .from(table)
    .select("display_order")
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return {
      displayOrder: null,
      error: databaseErrorMessage(error, "load content order"),
    };
  }
  return { displayOrder: data?.display_order ?? null, error: null };
}

export async function saveEducation(
  id: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string; status: string }>> {
  const session = await requireAdminAction();
  const parsed = educationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted education fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (id !== null && id !== undefined) {
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return { success: false, error: "This education identifier is invalid." };
    }
    const { data: current, error: loadError } = await session.supabase
      .from("education")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (loadError) {
      return {
        success: false,
        error: databaseErrorMessage(loadError, "load the education record"),
      };
    }
    if (!current) {
      return { success: false, error: "This education record no longer exists." };
    }

    const { data, error } = await session.supabase
      .from("education")
      .update(parsed.data)
      .eq("id", parsedId.data)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "save the education record"),
      };
    }
    if (!data) {
      return { success: false, error: "This education record could not be saved." };
    }
    const auditError = await writeAudit(
      session,
      "education",
      "update_education",
      data.id,
      `Updated education record at "${parsed.data.institution}".`,
      { status: data.status }
    );
    revalidateExperienceViews();
    return {
      success: true,
      data,
      ...(auditError ? { warning: auditError } : {}),
    };
  }

  const order = await latestDisplayOrder(session, "education");
  if (order.error) return { success: false, error: order.error };
  const { data, error } = await session.supabase
    .from("education")
    .insert({
      ...parsed.data,
      display_order: (order.displayOrder ?? -1) + 1,
      status: "draft",
    })
    .select("id, status")
    .single();
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "create the education record"),
    };
  }
  const auditError = await writeAudit(
    session,
    "education",
    "create_education",
    data.id,
    `Created draft education record at "${parsed.data.institution}".`,
    { status: data.status }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function saveExperience(
  id: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string; status: string }>> {
  const session = await requireAdminAction();
  const parsed = experienceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted experience fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (id !== null && id !== undefined) {
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return { success: false, error: "This experience identifier is invalid." };
    }
    const { data: current, error: loadError } = await session.supabase
      .from("experience")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (loadError) {
      return {
        success: false,
        error: databaseErrorMessage(loadError, "load the experience record"),
      };
    }
    if (!current) {
      return { success: false, error: "This experience record no longer exists." };
    }

    const { data, error } = await session.supabase
      .from("experience")
      .update(parsed.data)
      .eq("id", parsedId.data)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "save the experience record"),
      };
    }
    if (!data) {
      return { success: false, error: "This experience record could not be saved." };
    }
    const auditError = await writeAudit(
      session,
      "experience",
      "update_experience",
      data.id,
      `Updated experience record "${parsed.data.role_title}".`,
      { status: data.status }
    );
    revalidateExperienceViews();
    return {
      success: true,
      data,
      ...(auditError ? { warning: auditError } : {}),
    };
  }

  const order = await latestDisplayOrder(session, "experience");
  if (order.error) return { success: false, error: order.error };
  const { data, error } = await session.supabase
    .from("experience")
    .insert({
      ...parsed.data,
      display_order: (order.displayOrder ?? -1) + 1,
      status: "draft",
    })
    .select("id, status")
    .single();
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "create the experience record"),
    };
  }
  const auditError = await writeAudit(
    session,
    "experience",
    "create_experience",
    data.id,
    `Created draft experience record "${parsed.data.role_title}".`,
    { status: data.status }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function saveAchievement(
  id: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string; status: string }>> {
  const session = await requireAdminAction();
  const parsed = achievementSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted achievement fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (id !== null && id !== undefined) {
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return { success: false, error: "This achievement identifier is invalid." };
    }
    const { data: current, error: loadError } = await session.supabase
      .from("achievements")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (loadError) {
      return {
        success: false,
        error: databaseErrorMessage(loadError, "load the achievement"),
      };
    }
    if (!current) {
      return { success: false, error: "This achievement no longer exists." };
    }

    const { data, error } = await session.supabase
      .from("achievements")
      .update(parsed.data)
      .eq("id", parsedId.data)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "save the achievement"),
      };
    }
    if (!data) {
      return { success: false, error: "This achievement could not be saved." };
    }
    const auditError = await writeAudit(
      session,
      "achievements",
      "update_achievement",
      data.id,
      `Updated achievement "${parsed.data.title}".`,
      { status: data.status }
    );
    revalidateExperienceViews();
    return {
      success: true,
      data,
      ...(auditError ? { warning: auditError } : {}),
    };
  }

  const order = await latestDisplayOrder(session, "achievements");
  if (order.error) return { success: false, error: order.error };
  const { data, error } = await session.supabase
    .from("achievements")
    .insert({
      ...parsed.data,
      display_order: (order.displayOrder ?? -1) + 1,
      status: "draft",
    })
    .select("id, status")
    .single();
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "create the achievement"),
    };
  }
  const auditError = await writeAudit(
    session,
    "achievements",
    "create_achievement",
    data.id,
    `Created draft achievement "${parsed.data.title}".`,
    { status: data.status }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function saveCurrentlyExploring(
  id: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string; status: string }>> {
  const session = await requireAdminAction();
  const parsed = currentlyExploringSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted currently exploring fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (id !== null && id !== undefined) {
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return { success: false, error: "This item identifier is invalid." };
    }
    const { data: current, error: loadError } = await session.supabase
      .from("currently_exploring")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (loadError) {
      return {
        success: false,
        error: databaseErrorMessage(loadError, "load the currently exploring item"),
      };
    }
    if (!current) {
      return { success: false, error: "This item no longer exists." };
    }

    const { data, error } = await session.supabase
      .from("currently_exploring")
      .update(parsed.data)
      .eq("id", parsedId.data)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "save the currently exploring item"),
      };
    }
    if (!data) {
      return { success: false, error: "This item could not be saved." };
    }
    const auditError = await writeAudit(
      session,
      "currently_exploring",
      "update_currently_exploring",
      data.id,
      `Updated currently exploring item "${parsed.data.title}".`,
      { status: data.status }
    );
    revalidateExperienceViews();
    return {
      success: true,
      data,
      ...(auditError ? { warning: auditError } : {}),
    };
  }

  const order = await latestDisplayOrder(session, "currently_exploring");
  if (order.error) return { success: false, error: order.error };
  const { data, error } = await session.supabase
    .from("currently_exploring")
    .insert({
      ...parsed.data,
      display_order: (order.displayOrder ?? -1) + 1,
      status: "draft",
    })
    .select("id, status")
    .single();
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "create the currently exploring item"),
    };
  }
  const auditError = await writeAudit(
    session,
    "currently_exploring",
    "create_currently_exploring",
    data.id,
    `Created draft currently exploring item "${parsed.data.title}".`,
    { status: data.status }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data,
    ...(auditError ? { warning: auditError } : {}),
  };
}

async function changeAchievementStatus(
  session: AdminSession,
  id: string,
  targetStatus: ContentStatus
): Promise<ContentActionResult> {
  const { data: achievement, error: achievementError } = await session.supabase
    .from("achievements")
    .select("id, title, status, certificate_media_id")
    .eq("id", id)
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
  if (achievement.status === targetStatus) {
    return { success: true, data: undefined };
  }

  let asset:
    | {
        id: string;
        storage_bucket: "portfolio-public" | "portfolio-private";
        storage_path: string;
        is_public: boolean;
      }
    | null = null;
  if (achievement.certificate_media_id) {
    const { data, error } = await session.supabase
      .from("media_assets")
      .select("id, storage_bucket, storage_path, is_public")
      .eq("id", achievement.certificate_media_id)
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: databaseErrorMessage(error, "load the certificate image"),
      };
    }
    if (!data) {
      return {
        success: false,
        error: "The linked certificate image could not be found.",
      };
    }
    const bucket = storageBucketSchema.safeParse(data.storage_bucket);
    if (!bucket.success) {
      return {
        success: false,
        error: "The certificate image uses an unsupported storage location.",
      };
    }
    asset = { ...data, storage_bucket: bucket.data };
  }

  const targetBucket =
    targetStatus === "published" ? "portfolio-public" : "portfolio-private";
  const currentBucket = asset?.storage_bucket;
  const needsCopy = Boolean(asset && currentBucket !== targetBucket);
  if (asset && currentBucket && needsCopy) {
    const { error } = await session.supabase.storage
      .from(currentBucket)
      .copy(asset.storage_path, asset.storage_path, {
        destinationBucket: targetBucket,
      });
    if (error) {
      console.error("[admin/experience] Certificate copy failed", {
        code: error.name,
        achievementId: id,
      });
      return {
        success: false,
        error: "The certificate image could not be prepared for this status change.",
      };
    }
  }

  const { error: statusError } = await session.supabase
    .from("achievements")
    .update({ status: targetStatus })
    .eq("id", id);
  if (statusError) {
    let cleanupFailed = false;
    if (asset && needsCopy) {
      const { error: copyRollbackError } = await session.supabase.storage
        .from(targetBucket)
        .remove([asset.storage_path]);
      if (copyRollbackError) {
        cleanupFailed = true;
        console.error("[admin/experience] Certificate copy rollback failed", {
          code: copyRollbackError.name,
          achievementId: id,
        });
      }
    }
    return {
      success: false,
      error: cleanupFailed
        ? "The status change failed and its copied certificate image could not be cleaned up. Contact the administrator."
        : databaseErrorMessage(
            statusError,
            targetStatus === "published"
              ? "publish the achievement"
              : "change the achievement status"
          ),
    };
  }

  if (asset && (needsCopy || asset.is_public !== (targetStatus === "published"))) {
    const { error } = await session.supabase
      .from("media_assets")
      .update({
        storage_bucket: targetBucket,
        is_public: targetStatus === "published",
      })
      .eq("id", asset.id);
    if (error) {
      const { error: statusRollbackError } = await session.supabase
        .from("achievements")
        .update({ status: achievement.status })
        .eq("id", id);
      let copyRollbackError: { name: string } | null = null;
      if (needsCopy) {
        const rollback = await session.supabase.storage
          .from(targetBucket)
          .remove([asset.storage_path]);
        copyRollbackError = rollback.error;
        if (rollback.error) {
          console.error("[admin/experience] Certificate copy rollback failed", {
            code: rollback.error.name,
            achievementId: id,
          });
        }
      }
      if (statusRollbackError || copyRollbackError) {
        revalidateExperienceViews();
        console.error("[admin/experience] Achievement status rollback failed", {
          code: statusRollbackError?.code,
          achievementId: id,
        });
      }
      return {
        success: false,
        error:
          statusRollbackError || copyRollbackError
            ? "The status change failed and could not be fully rolled back. Contact the administrator."
            : databaseErrorMessage(error, "update certificate visibility"),
      };
    }
  }

  let warning: string | undefined;
  if (asset && needsCopy && currentBucket) {
    const { error } = await session.supabase.storage
      .from(currentBucket)
      .remove([asset.storage_path]);
    if (error) {
      if (targetStatus !== "published") {
        const { error: metadataRollbackError } = await session.supabase
          .from("media_assets")
          .update({
            storage_bucket: currentBucket,
            is_public: asset.is_public,
          })
          .eq("id", asset.id);
        const { error: statusRollbackError } = await session.supabase
          .from("achievements")
          .update({ status: achievement.status })
          .eq("id", id);
        const { error: copyRollbackError } = await session.supabase.storage
          .from(targetBucket)
          .remove([asset.storage_path]);
        if (metadataRollbackError || statusRollbackError || copyRollbackError) {
          console.error("[admin/experience] Certificate visibility rollback failed", {
            metadataCode: metadataRollbackError?.code,
            statusCode: statusRollbackError?.code,
            copyCode: copyRollbackError?.name,
            achievementId: id,
          });
          return {
            success: false,
            error: "The status change and certificate cleanup could not be rolled back. Contact the administrator.",
          };
        }
        return {
          success: false,
          error: "The public certificate copy could not be removed; the status change was rolled back.",
        };
      }
      warning =
        "The achievement was published, but its old private certificate copy could not be removed.";
    }
  }

  const action = targetStatus === "published"
    ? "publish_achievement"
    : targetStatus === "draft"
      ? "unpublish_achievement"
      : "archive_achievement";
  const auditError = await writeAudit(
    session,
    "achievements",
    action,
    id,
    `${targetStatus === "published" ? "Published" : targetStatus === "draft" ? "Unpublished" : "Archived"} achievement "${achievement.title}".`,
    { previousStatus: achievement.status, status: targetStatus }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data: undefined,
    ...([auditError, warning].filter(Boolean).length
      ? { warning: [auditError, warning].filter(Boolean).join(" ") }
      : {}),
  };
}

export async function setContentStatus(
  table: unknown,
  id: unknown,
  status: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const parsedTable = contentTableSchema.safeParse(table);
  const parsedId = uuidSchema.safeParse(id);
  const parsedStatus = statusSchema.safeParse(status);
  if (!parsedTable.success || !parsedId.success || !parsedStatus.success) {
    return { success: false, error: "The requested content status change is invalid." };
  }

  if (parsedTable.data === "achievements") {
    return changeAchievementStatus(
      session,
      parsedId.data,
      parsedStatus.data
    );
  }

  const { data: current, error: loadError } = await session.supabase
    .from(parsedTable.data)
    .select("id, status")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: databaseErrorMessage(loadError, "load the content item"),
    };
  }
  if (!current) return { success: false, error: "This content item no longer exists." };
  if (current.status === parsedStatus.data) {
    return { success: true, data: undefined };
  }

  const { error } = await session.supabase
    .from(parsedTable.data)
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data);
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "change the content status"),
    };
  }
  const action = parsedStatus.data === "published"
    ? `publish_${parsedTable.data}`
    : parsedStatus.data === "draft"
      ? `unpublish_${parsedTable.data}`
      : `archive_${parsedTable.data}`;
  const auditError = await writeAudit(
    session,
    parsedTable.data,
    action,
    parsedId.data,
    `${parsedStatus.data === "published" ? "Published" : parsedStatus.data === "draft" ? "Unpublished" : "Archived"} ${parsedTable.data.replaceAll("_", " ")} item.`,
    { previousStatus: current.status, status: parsedStatus.data }
  );
  revalidateExperienceViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function reorderContent(
  table: unknown,
  id: unknown,
  direction: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const parsedTable = contentTableSchema.safeParse(table);
  const parsedId = uuidSchema.safeParse(id);
  const parsedDirection = directionSchema.safeParse(direction);
  if (!parsedTable.success || !parsedId.success || !parsedDirection.success) {
    return { success: false, error: "The requested content order is invalid." };
  }

  const { data: current, error: currentError } = await session.supabase
    .from(parsedTable.data)
    .select("id, status, display_order")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (currentError) {
    return {
      success: false,
      error: databaseErrorMessage(currentError, "load content order"),
    };
  }
  if (!current) return { success: false, error: "This content item no longer exists." };

  const neighborQuery = session.supabase
    .from(parsedTable.data)
    .select("id, display_order")
    .eq("status", current.status);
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
      error: databaseErrorMessage(neighborError, "load content order"),
    };
  }
  if (!neighbor) return { success: true, data: undefined };

  const first = await session.supabase
    .from(parsedTable.data)
    .update({ display_order: neighbor.display_order })
    .eq("id", current.id);
  if (first.error) {
    return {
      success: false,
      error: databaseErrorMessage(first.error, "reorder the content item"),
    };
  }
  const second = await session.supabase
    .from(parsedTable.data)
    .update({ display_order: current.display_order })
    .eq("id", neighbor.id);
  if (second.error) {
    const { error: rollbackError } = await session.supabase
      .from(parsedTable.data)
      .update({ display_order: current.display_order })
      .eq("id", current.id);
    if (rollbackError) {
      console.error("[admin/experience] Content order rollback failed", {
        code: rollbackError.code,
        table: parsedTable.data,
      });
      return {
        success: false,
        error: "The order could not be saved and automatic rollback failed. Refresh to check the list.",
      };
    }
    return {
      success: false,
      error: databaseErrorMessage(second.error, "reorder the content item"),
    };
  }

  const auditError = await writeAudit(
    session,
    parsedTable.data,
    `reorder_${parsedTable.data}`,
    current.id,
    `Reordered ${parsedTable.data.replaceAll("_", " ")} item.`
  );
  revalidateExperienceViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function deleteContent(
  table: unknown,
  id: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const parsedTable = contentTableSchema.safeParse(table);
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedTable.success || !parsedId.success) {
    return { success: false, error: "The requested content item is invalid." };
  }

  const { data: current, error: loadError } = await session.supabase
    .from(parsedTable.data)
    .select("id")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: databaseErrorMessage(loadError, "load the content item"),
    };
  }
  if (!current) return { success: false, error: "This content item no longer exists." };

  if (parsedTable.data === "achievements") {
    const { data: achievement, error: mediaError } = await session.supabase
      .from("achievements")
      .select("certificate_media_id")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (mediaError) {
      return {
        success: false,
        error: databaseErrorMessage(mediaError, "load the achievement"),
      };
    }
    if (!achievement) {
      return { success: false, error: "This achievement no longer exists." };
    }
    if (achievement.certificate_media_id) {
      return {
        success: false,
        error: "Remove the certificate image before deleting this achievement.",
      };
    }
  }

  const { error } = await session.supabase
    .from(parsedTable.data)
    .delete()
    .eq("id", parsedId.data);
  if (error) {
    return {
      success: false,
      error: databaseErrorMessage(error, "delete the content item"),
    };
  }
  const auditError = await writeAudit(
    session,
    parsedTable.data,
    `delete_${parsedTable.data}`,
    parsedId.data,
    `Deleted ${parsedTable.data.replaceAll("_", " ")} item.`
  );
  revalidateExperienceViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}
