import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import {
  publishDraftSections,
  reorderDraftSections,
  saveDraftSection,
} from "@/app/admin/sections/actions";
import { getSectionConfigForm } from "@/lib/sections/registry";

const sectionId = "8a7304b5-393a-4b9a-93ae-2343aab34a90";

function makeSession(options?: {
  section?: { id: string; section_key: string } | null;
  sections?: Array<{ id: string; display_order: number }>;
}) {
  const sectionQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({
      data: options?.sections ?? [],
      error: null,
    }),
    maybeSingle: vi.fn().mockResolvedValue({
      data: options?.section ?? { id: sectionId, section_key: "projects" },
      error: null,
    }),
    update: vi.fn().mockReturnThis(),
  };
  const auditQuery = {
    insert: vi.fn().mockResolvedValue({ error: null }),
  };
  const session = {
    user: { id: "admin-user" },
    supabase: {
      from: vi.fn((table: string) =>
        table === "admin_audit_logs" ? auditQuery : sectionQuery
      ),
      rpc: vi.fn().mockResolvedValue({ error: null }),
    },
  };
  return { session, sectionQuery, auditQuery };
}

describe("admin site section actions", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
    revalidatePath.mockReset();
    revalidateTag.mockReset();
  });

  describe("section registry config forms", () => {
    it("generates editable fields and choices from the registered Zod schema", () => {
      const form = getSectionConfigForm("projects", {
        maxItems: 12,
        columns: 2,
        featuredOnly: true,
      });

      expect(form?.valid).toBe(true);
      expect(form?.fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: "maxItems",
            kind: "number",
            minimum: 1,
            maximum: 100,
            defaultValue: 12,
          }),
          expect.objectContaining({
            name: "columns",
            kind: "choice",
            choices: [2, 3],
            defaultValue: 2,
          }),
          expect.objectContaining({
            name: "featuredOnly",
            kind: "boolean",
            defaultValue: true,
          }),
        ])
      );
    });

    it("provides schema defaults when persisted config is invalid", () => {
      const form = getSectionConfigForm("projects", { columns: 5 });

      expect(form?.valid).toBe(false);
      expect(form?.config).toEqual({
        maxItems: 8,
        columns: 3,
        featuredOnly: false,
      });
    });
  });

  it("checks admin authorization before validating or mutating each action", async () => {
    const actions = [
      saveDraftSection({}),
      reorderDraftSections({ ids: ["invalid"] }),
      publishDraftSections({ unexpected: true }),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });

  it("rejects config that does not match the section registry schema", async () => {
    const { session, sectionQuery } = makeSession();
    requireAdminAction.mockResolvedValue(session);

    const result = await saveDraftSection({
      id: sectionId,
      title: "Featured projects",
      description: "",
      is_enabled: true,
      config: { maxItems: 8, columns: 5, featuredOnly: false },
    });

    expect(result.success).toBe(false);
    expect(sectionQuery.update).not.toHaveBeenCalled();
  });

  it("saves a validated draft order without updating published rows", async () => {
    const firstId = sectionId;
    const secondId = "30dd1848-02ea-4af4-a11e-f0ce1fd13498";
    const { session, sectionQuery } = makeSession({
      sections: [
        { id: firstId, display_order: 1 },
        { id: secondId, display_order: 2 },
      ],
    });
    requireAdminAction.mockResolvedValue(session);

    const result = await reorderDraftSections({ ids: [secondId, firstId] });

    expect(result.success).toBe(true);
    expect(sectionQuery.update.mock.calls).toEqual([
      [{ display_order: 1 }],
      [{ display_order: 2 }],
    ]);
    expect(sectionQuery.eq).toHaveBeenCalledWith("stage", "draft");
  });

  it("publishes the draft sections through the RPC, audits and revalidates public content", async () => {
    const { session, auditQuery } = makeSession();
    requireAdminAction.mockResolvedValue(session);

    const result = await publishDraftSections({});

    expect(result).toEqual({ success: true });
    expect(session.supabase.rpc).toHaveBeenCalledWith("publish_site_sections");
    expect(auditQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "publish_site_sections",
        entity_type: "site_sections",
        admin_user_id: "admin-user",
      })
    );
    expect(revalidateTag).toHaveBeenCalledWith("portfolio:published", {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
});
