"use server";

import { z } from "zod";
import { requireAdminAction } from "@/lib/auth/require-admin";
import { writeContentAudit, revalidateContentViews } from "@/lib/admin/content-action-helpers";
import { moveOrderedContent } from "@/lib/admin/reorder-content";
import { adminContentIdSchema, socialLinkSchema } from "@/lib/validation/admin-content";

export type SocialLinkActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | { success: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

function dbError(error: { code?: string }, operation: string): string {
  console.error(`[admin/social-links] Could not ${operation}`, {
    code: error.code,
  });
  if (error.code === "23505") return "A social link with that platform already exists.";
  return `Could not ${operation}. Please try again.`;
}

export async function saveSocialLink(
  socialLinkId: unknown,
  input: unknown
): Promise<SocialLinkActionResult<{ id: string }>> {
  const session = await requireAdminAction();
  const parsed = socialLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Check the highlighted social link fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const id =
    socialLinkId === null || socialLinkId === undefined
      ? null
      : adminContentIdSchema.safeParse(socialLinkId);
  if (id && !id.success) {
    return { success: false, error: "This social link identifier is invalid." };
  }

  let savedId: string;
  if (id && id.success) {
    const { data, error } = await session.supabase
      .from("social_links")
      .update(parsed.data)
      .eq("id", id.data)
      .select("id")
      .maybeSingle();
    if (error) {
      return {
        success: false,
        error: dbError(error, "save the social link"),
      };
    }
    if (!data) return { success: false, error: "This social link no longer exists." };
    savedId = data.id;
  } else {
    const { data: last, error: orderError } = await session.supabase
      .from("social_links")
      .select("display_order")
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) {
      return {
        success: false,
        error: dbError(orderError, "load social link order"),
      };
    }
    const { data, error } = await session.supabase
      .from("social_links")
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
        error: dbError(error, "create the social link"),
      };
    }
    savedId = data.id;
  }

  const auditError = await writeContentAudit(session, {
    action: id ? "update_social_link" : "create_social_link",
    entityType: "social_links",
    entityId: savedId,
    summary: `${id ? "Updated" : "Created"} social link "${parsed.data.label}".`,
    diff: {
      platform: parsed.data.platform,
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

export async function deleteSocialLink(
  socialLinkId: unknown
): Promise<SocialLinkActionResult> {
  const session = await requireAdminAction();
  const parsedId = adminContentIdSchema.safeParse(socialLinkId);
  if (!parsedId.success) {
    return { success: false, error: "This social link identifier is invalid." };
  }
  const { data: socialLink, error: loadError } = await session.supabase
    .from("social_links")
    .select("id, label")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) {
    return {
      success: false,
      error: dbError(loadError, "load the social link"),
    };
  }
  if (!socialLink) {
    return { success: false, error: "This social link no longer exists." };
  }
  const { error } = await session.supabase
    .from("social_links")
    .delete()
    .eq("id", socialLink.id);
  if (error) {
    return {
      success: false,
      error: dbError(error, "delete the social link"),
    };
  }
  const auditError = await writeContentAudit(session, {
    action: "delete_social_link",
    entityType: "social_links",
    entityId: socialLink.id,
    summary: `Deleted social link "${socialLink.label}".`,
  });
  revalidateContentViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}

export async function reorderSocialLink(
  socialLinkId: unknown,
  direction: unknown
): Promise<SocialLinkActionResult> {
  const session = await requireAdminAction();
  const id = adminContentIdSchema.safeParse(socialLinkId);
  const order = z.enum(["up", "down"]).safeParse(direction);
  if (!id.success || !order.success) {
    return { success: false, error: "The social link reorder request is invalid." };
  }
  const { data: rows, error } = await session.supabase
    .from("social_links")
    .select("id, label, display_order")
    .order("display_order", { ascending: true })
    .order("label", { ascending: true });
  if (error) {
    return {
      success: false,
      error: dbError(error, "load social link order"),
    };
  }
  const current = rows?.find(({ id: rowId }) => rowId === id.data);
  if (!current) return { success: false, error: "This social link no longer exists." };

  const moved = await moveOrderedContent(
    rows ?? [],
    current.id,
    order.data,
    async (rowId, displayOrder) => {
      const { error: updateError } = await session.supabase
        .from("social_links")
        .update({ display_order: displayOrder })
        .eq("id", rowId);
      return { error: updateError };
    }
  );
  if (!moved.success) return { success: false, error: moved.error };
  if (!moved.changed) return { success: true, data: undefined };

  const auditError = await writeContentAudit(session, {
    action: "reorder_social_link",
    entityType: "social_links",
    entityId: current.id,
    summary: `Reordered social link "${current.label}".`,
    diff: { previousOrder: moved.previousOrder, newOrder: moved.newOrder },
  });
  revalidateContentViews();
  return {
    success: true,
    data: undefined,
    ...(auditError ? { warning: auditError } : {}),
  };
}
