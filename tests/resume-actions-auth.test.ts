import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import {
  registerResumeUpload,
  setActiveResume,
  setResumeStatus,
} from "@/app/admin/resume/actions";

describe("resume action authorization", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
    revalidatePath.mockReset();
    revalidateTag.mockReset();
  });

  it("checks admin authorization before validating or mutating every action", async () => {
    const actions = [
      registerResumeUpload({}),
      setResumeStatus("invalid", "archived"),
      setActiveResume("invalid"),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });

  it("activates only a published resume through the transactional RPC", async () => {
    const resumeQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
          title: "Resume",
          version_label: "v1",
          status: "published",
          is_active: false,
        },
        error: null,
      }),
    };
    const auditQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const session = {
      user: { id: "admin-user" },
      supabase: {
        from: vi.fn((table: string) =>
          table === "resume_assets" ? resumeQuery : auditQuery
        ),
        rpc: vi.fn().mockResolvedValue({ error: null }),
      },
    };
    requireAdminAction.mockResolvedValue(session);

    const result = await setActiveResume("8a7304b5-393a-4b9a-93ae-2343aab34a90");

    expect(result).toEqual({ success: true, data: undefined });
    expect(session.supabase.rpc).toHaveBeenCalledWith("set_active_resume", {
      p_id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
    });
    expect(auditQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "activate_resume",
        entity_type: "resume_assets",
      })
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("does not call the RPC for an unpublished resume", async () => {
    const resumeQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
          title: "Resume",
          version_label: "v1",
          status: "draft",
          is_active: false,
        },
        error: null,
      }),
    };
    const rpc = vi.fn();
    requireAdminAction.mockResolvedValue({
      supabase: {
        from: vi.fn(() => resumeQuery),
        rpc,
      },
    });

    const result = await setActiveResume("8a7304b5-393a-4b9a-93ae-2343aab34a90");

    expect(result).toEqual({
      success: false,
      error: "Publish this resume before making it active.",
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("deactivates an active resume in the same update that archives it", async () => {
    const updateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const resumeQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
          title: "Resume",
          version_label: "v1",
          status: "published",
          is_active: true,
        },
        error: null,
      }),
      update: vi.fn().mockReturnValue(updateQuery),
    };
    const auditQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    requireAdminAction.mockResolvedValue({
      user: { id: "admin-user" },
      supabase: {
        from: vi.fn((table: string) =>
          table === "resume_assets" ? resumeQuery : auditQuery
        ),
      },
    });

    const result = await setResumeStatus(
      "8a7304b5-393a-4b9a-93ae-2343aab34a90",
      "archived"
    );

    expect(result).toEqual({ success: true, data: undefined });
    expect(resumeQuery.update).toHaveBeenCalledWith({
      status: "archived",
      is_active: false,
    });
  });
});
