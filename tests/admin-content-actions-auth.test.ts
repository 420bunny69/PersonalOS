import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import {
  deleteSkill,
  deleteSkillCategory,
  reorderSkill,
  reorderSkillCategory,
  saveSkill,
  saveSkillCategory,
} from "@/app/admin/skills/actions";
import {
  publishDraftProfile,
  saveDraftProfile,
} from "@/app/admin/profile/actions";
import {
  deleteSocialLink,
  reorderSocialLink,
  saveSocialLink,
} from "@/app/admin/social-links/actions";

describe("admin content action authorization", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
    revalidatePath.mockReset();
    revalidateTag.mockReset();
  });

  it("checks admin authorization before every content mutation", async () => {
    const actions = [
      saveSkillCategory(null, {}),
      deleteSkillCategory("invalid"),
      saveSkill(null, {}),
      deleteSkill("invalid"),
      reorderSkillCategory("invalid", "up"),
      reorderSkill("invalid", "up"),
      saveSocialLink(null, {}),
      deleteSocialLink("invalid"),
      reorderSocialLink("invalid", "up"),
      saveDraftProfile({}),
      publishDraftProfile(),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });

  it("publishes the draft profile through the database RPC and audits it", async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "8a7304b5-393a-4b9a-93ae-2343aab34a90" },
        error: null,
      }),
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const session = {
      user: { id: "admin-user" },
      supabase: {
        from: vi.fn().mockReturnValue(query),
        rpc: vi.fn().mockResolvedValue({ error: null }),
      },
    };
    requireAdminAction.mockResolvedValue(session);

    const result = await publishDraftProfile();

    expect(result).toEqual({ success: true });
    expect(session.supabase.rpc).toHaveBeenCalledWith("publish_profile");
    expect(session.supabase.from).toHaveBeenCalledWith("admin_audit_logs");
    expect(query.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "publish_profile",
        entity_type: "profiles",
        entity_id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
      })
    );
    expect(revalidateTag).toHaveBeenCalledWith("portfolio:published", {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
});
