import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

import {
  deleteProject,
  publishProject,
  registerProjectMedia,
  removeProjectMedia,
  reorderProject,
  reorderProjectMedia,
  saveProject,
  setProjectCover,
  unpublishProject,
} from "@/app/admin/projects/actions";

describe("project Server Action authorization", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
  });

  it("checks admin authorization before processing every project mutation", async () => {
    const actions = [
      saveProject(null, {}),
      registerProjectMedia({}),
      publishProject("invalid"),
      unpublishProject("invalid"),
      reorderProject("invalid", "up"),
      reorderProjectMedia("invalid", "invalid", "up"),
      deleteProject("invalid"),
      removeProjectMedia("invalid", "invalid"),
      setProjectCover("invalid", "invalid"),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });
});
