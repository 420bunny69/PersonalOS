"use server";

import { z } from "zod";
import { requireAdminAction } from "@/lib/auth/require-admin";
import {
  adminContentIdSchema,
  skillCategorySchema,
  skillSchema,
} from "@/lib/validation/admin-content";
import {
  revalidateContentViews,
  writeContentAudit,
} from "@/lib/admin/content-action-helpers";
import { moveOrderedContent } from "@/lib/admin/reorder-content";

export type ContentActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

function dbError(
  error: { code?: string },
  operation: string,
  duplicateMessage: string
): string {
  console.error(`[admin/skills] Could not ${operation}`, { code: error.code });
  return error.code === "23505"
    ? duplicateMessage
    : `Could not ${operation}. Please try again.`;
}

export async function saveSkillCategory(
  categoryId: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string }>> {
  const session = await requireAdminAction();
  const parsed = skillCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted category fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const id =
    categoryId === null || categoryId === undefined
      ? null
      : adminContentIdSchema.safeParse(categoryId);
  if (id && !id.success) {
    return { success: false, error: "This category identifier is invalid." };
  }

  let savedId: string;
  if (id && id.success) {
    const { data: current, error: currentError } = await session.supabase
      .from("skill_categories")
      .select("id")
      .eq("id", id.data)
      .maybeSingle();
    if (currentError) {
      return {
        success: false,
        error: dbError(currentError, "load the category", "That category slug is already in use."),
      };
    }
    if (!current) return { success: false, error: "This category no longer exists." };

    const { data, error } = await session.supabase
      .from("skill_categories")
      .update(parsed.data)
      .eq("id", id.data)
      .select("id, name, status")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: dbError(error, "save the category", "That category slug is already in use."),
      };
    }
    if (!data) return { success: false, error: "This category could not be saved." };
    savedId = data.id;
  } else {
    const { data: last, error: orderError } = await session.supabase
      .from("skill_categories")
      .select("display_order")
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) {
      return {
        success: false,
        error: dbError(orderError, "load category order", "That category slug is already in use."),
      };
    }
    const { data, error } = await session.supabase
      .from("skill_categories")
      .insert({
        ...parsed.data,
        status: "draft",
        display_order: (last?.display_order ?? -1) + 1,
      })
      .select("id, name, status")
      .single();
    if (error) {
      return {
        success: false,
        error: dbError(error, "create the category", "That category slug is already in use."),
      };
    }
    savedId = data.id;
  }

  const auditError = await writeContentAudit(session, {
    action: id ? "update_skill_category" : "create_skill_category",
    entityType: "skill_categories",
    entityId: savedId,
    summary: `${id ? "Updated" : "Created"} skill category "${parsed.data.name}".`,
    diff: { status: id ? parsed.data.status : "draft", slug: parsed.data.slug },
  });
  revalidateContentViews();
  return {
    success: true,
    data: { id: savedId },
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function deleteSkillCategory(
  categoryId: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const parsedId = adminContentIdSchema.safeParse(categoryId);
  if (!parsedId.success) {
    return { success: false, error: "This category identifier is invalid." };
  }
  const { data: category, error: loadError } = await session.supabase
    .from("skill_categories")
    .select("id, name")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: dbError(loadError, "load the category", "Could not delete the category."),
    };
  }
  if (!category) return { success: false, error: "This category no longer exists." };

  const { count, error: skillsError } = await session.supabase
    .from("skills")
    .select("id", { count: "exact", head: true })
    .eq("category_id", category.id);
  if (skillsError) {
    return {
      success: false,
      error: dbError(skillsError, "check category skills", "Could not delete the category."),
    };
  }
  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: "Move or delete this category's skills before deleting the category.",
    };
  }

  const { error } = await session.supabase
    .from("skill_categories")
    .delete()
    .eq("id", category.id);
  if (error) {
    return {
      success: false,
      error: dbError(error, "delete the category", "Could not delete the category."),
    };
  }
  const auditError = await writeContentAudit(session, {
    action: "delete_skill_category",
    entityType: "skill_categories",
    entityId: category.id,
    summary: `Deleted skill category "${category.name}".`,
  });
  revalidateContentViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function saveSkill(
  skillId: unknown,
  input: unknown
): Promise<ContentActionResult<{ id: string }>> {
  const session = await requireAdminAction();
  const parsed = skillSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted skill fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const id =
    skillId === null || skillId === undefined
      ? null
      : adminContentIdSchema.safeParse(skillId);
  if (id && !id.success) {
    return { success: false, error: "This skill identifier is invalid." };
  }

  const { data: category, error: categoryError } = await session.supabase
    .from("skill_categories")
    .select("id, status")
    .eq("id", parsed.data.category_id)
    .maybeSingle();
  if (categoryError) {
    return {
      success: false,
      error: dbError(categoryError, "load the skill category", "Could not save this skill."),
    };
  }
  if (!category) return { success: false, error: "Choose an existing category." };
  if (category.status === "archived") {
    return {
      success: false,
      error: "Choose a category that is not archived.",
      fieldErrors: { category_id: ["Choose a category that is not archived."] },
    };
  }
  if (parsed.data.status === "published" && category.status !== "published") {
    return {
      success: false,
      error: "Publish this skill's category before publishing the skill.",
      fieldErrors: {
        category_id: ["Publish this skill's category before publishing the skill."],
      },
    };
  }

  let savedId: string;
  if (id && id.success) {
    const { data, error } = await session.supabase
      .from("skills")
      .update(parsed.data)
      .eq("id", id.data)
      .select("id")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: dbError(error, "save the skill", "Could not save this skill."),
      };
    }
    if (!data) return { success: false, error: "This skill no longer exists." };
    savedId = data.id;
  } else {
    const { data: last, error: orderError } = await session.supabase
      .from("skills")
      .select("display_order")
      .eq("category_id", parsed.data.category_id)
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) {
      return {
        success: false,
        error: dbError(orderError, "load skill order", "Could not save this skill."),
      };
    }
    const { data, error } = await session.supabase
      .from("skills")
      .insert({
        ...parsed.data,
        status: "draft",
        display_order: (last?.display_order ?? -1) + 1,
      })
      .select("id")
      .single();
    if (error) {
      return {
        success: false,
        error: dbError(error, "create the skill", "Could not save this skill."),
      };
    }
    savedId = data.id;
  }
  const auditError = await writeContentAudit(session, {
    action: id ? "update_skill" : "create_skill",
    entityType: "skills",
    entityId: savedId,
    summary: `${id ? "Updated" : "Created"} skill "${parsed.data.name}".`,
    diff: {
      categoryId: parsed.data.category_id,
      status: id ? parsed.data.status : "draft",
    },
  });
  revalidateContentViews();
  return {
    success: true,
    data: { id: savedId },
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function deleteSkill(
  skillId: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const parsedId = adminContentIdSchema.safeParse(skillId);
  if (!parsedId.success) {
    return { success: false, error: "This skill identifier is invalid." };
  }
  const { data: skill, error: loadError } = await session.supabase
    .from("skills")
    .select("id, name")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: dbError(loadError, "load the skill", "Could not delete the skill."),
    };
  }
  if (!skill) return { success: false, error: "This skill no longer exists." };
  const { error } = await session.supabase
    .from("skills")
    .delete()
    .eq("id", skill.id);
  if (error) {
    return {
      success: false,
      error: dbError(error, "delete the skill", "Could not delete the skill."),
    };
  }
  const auditError = await writeContentAudit(session, {
    action: "delete_skill",
    entityType: "skills",
    entityId: skill.id,
    summary: `Deleted skill "${skill.name}".`,
  });
  revalidateContentViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function reorderSkillCategory(
  categoryId: unknown,
  direction: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const id = adminContentIdSchema.safeParse(categoryId);
  const order = z.enum(["up", "down"]).safeParse(direction);
  if (!id.success || !order.success) {
    return { success: false, error: "The category reorder request is invalid." };
  }
  const { data: rows, error } = await session.supabase
    .from("skill_categories")
    .select("id, name, display_order")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    return {
      success: false,
      error: dbError(error, "load category order", "Could not reorder categories."),
    };
  }
  const current = rows?.find(({ id: rowId }) => rowId === id.data);
  if (!current) return { success: false, error: "This category no longer exists." };
  const moved = await moveOrderedContent(
    rows ?? [],
    current.id,
    order.data,
    async (rowId, displayOrder) => {
      const { error: updateError } = await session.supabase
        .from("skill_categories")
        .update({ display_order: displayOrder })
        .eq("id", rowId);
      return { error: updateError };
    }
  );
  if (!moved.success) return { success: false, error: moved.error };
  if (!moved.changed) return { success: true, data: undefined };
  const auditError = await writeContentAudit(session, {
    action: "reorder_skill_category",
    entityType: "skill_categories",
    entityId: current.id,
    summary: `Reordered skill category "${current.name}".`,
    diff: { previousOrder: moved.previousOrder, newOrder: moved.newOrder },
  });
  revalidateContentViews();
  return { success: true, data: undefined, ...(auditError ? { warning: auditError } : {}) };
}

export async function reorderSkill(
  skillId: unknown,
  direction: unknown
): Promise<ContentActionResult> {
  const session = await requireAdminAction();
  const id = adminContentIdSchema.safeParse(skillId);
  const order = z.enum(["up", "down"]).safeParse(direction);
  if (!id.success || !order.success) {
    return { success: false, error: "The skill reorder request is invalid." };
  }
  const { data: current, error: currentError } = await session.supabase
    .from("skills")
    .select("id, name, category_id, display_order")
    .eq("id", id.data)
    .maybeSingle();
  if (currentError) {
    return {
      success: false,
      error: dbError(currentError, "load skill order", "Could not reorder skills."),
    };
  }
  if (!current) return { success: false, error: "This skill no longer exists." };

  const { data: rows, error } = await session.supabase
    .from("skills")
    .select("id, display_order")
    .eq("category_id", current.category_id)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    return {
      success: false,
      error: dbError(error, "load skill order", "Could not reorder skills."),
    };
  }
  const orderedRows = rows ?? [];
  const moved = await moveOrderedContent(
    orderedRows,
    current.id,
    order.data,
    async (rowId, displayOrder) => {
      const { error: updateError } = await session.supabase
        .from("skills")
        .update({ display_order: displayOrder })
        .eq("id", rowId);
      return { error: updateError };
    }
  );
  if (!moved.success) return { success: false, error: moved.error };
  if (!moved.changed) return { success: true, data: undefined };
  const auditError = await writeContentAudit(session, {
    action: "reorder_skill",
    entityType: "skills",
    entityId: current.id,
    summary: `Reordered skill "${current.name}".`,
    diff: { previousOrder: moved.previousOrder, newOrder: moved.newOrder },
  });
  revalidateContentViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}
