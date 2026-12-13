import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import { setContentStatus } from "@/app/admin/experience/actions";

describe("achievement certificate publication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("promotes a private certificate when its achievement is published", async () => {
    const achievementUpdate = {
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const achievementQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
          title: "Certificate",
          status: "draft",
          certificate_media_id: "2ca7952f-7917-4a14-9e45-018e7494fbc2",
        },
        error: null,
      }),
      update: vi.fn().mockReturnValue(achievementUpdate),
    };
    const mediaUpdate = {
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const mediaQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "2ca7952f-7917-4a14-9e45-018e7494fbc2",
          storage_bucket: "portfolio-private",
          storage_path: "certificates/achievement/certificate.png",
          is_public: false,
        },
        error: null,
      }),
      update: vi.fn().mockReturnValue(mediaUpdate),
    };
    const auditQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const privateStorage = {
      copy: vi.fn().mockResolvedValue({ error: null }),
      remove: vi.fn().mockResolvedValue({ error: null }),
    };
    const session = {
      user: { id: "admin-user" },
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "achievements") return achievementQuery;
          if (table === "media_assets") return mediaQuery;
          return auditQuery;
        }),
        storage: {
          from: vi.fn(() => privateStorage),
        },
      },
    };
    requireAdminAction.mockResolvedValue(session);

    const result = await setContentStatus(
      "achievements",
      "8a7304b5-393a-4b9a-93ae-2343aab34a90",
      "published"
    );

    expect(result.success).toBe(true);
    expect(privateStorage.copy).toHaveBeenCalledWith(
      "certificates/achievement/certificate.png",
      "certificates/achievement/certificate.png",
      { destinationBucket: "portfolio-public" }
    );
    expect(achievementQuery.update).toHaveBeenCalledWith({
      status: "published",
    });
    expect(mediaQuery.update).toHaveBeenCalledWith({
      storage_bucket: "portfolio-public",
      is_public: true,
    });
    expect(privateStorage.remove).toHaveBeenCalledWith([
      "certificates/achievement/certificate.png",
    ]);
    expect(revalidateTag).toHaveBeenCalledWith("portfolio:published", {
      expire: 0,
    });
  });
});
