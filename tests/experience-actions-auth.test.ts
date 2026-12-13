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
  deleteContent,
  reorderContent,
  saveAchievement,
  saveCurrentlyExploring,
  saveEducation,
  saveExperience,
  setContentStatus,
} from "@/app/admin/experience/actions";
import {
  registerAchievementCertificate,
  removeAchievementCertificate,
} from "@/app/admin/experience/media-actions";

describe("education and activity action authorization", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
  });

  it("checks admin authorization before validating or mutating every action", async () => {
    const actions = [
      saveEducation(null, {}),
      saveExperience(null, {}),
      saveAchievement(null, {}),
      saveCurrentlyExploring(null, {}),
      setContentStatus("education", "invalid", "draft"),
      reorderContent("education", "invalid", "up"),
      deleteContent("education", "invalid"),
      registerAchievementCertificate({}),
      removeAchievementCertificate("invalid"),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });
});
