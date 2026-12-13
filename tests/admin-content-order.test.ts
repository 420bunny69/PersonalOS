import { describe, expect, it, vi } from "vitest";
import { moveOrderedContent } from "@/lib/admin/reorder-content";

describe("admin content ordering", () => {
  it("reorders entries when existing display orders are tied", async () => {
    const persistOrder = vi.fn().mockResolvedValue({ error: null });
    const result = await moveOrderedContent(
      [
        { id: "alpha", display_order: 0 },
        { id: "beta", display_order: 0 },
      ],
      "beta",
      "up",
      persistOrder
    );

    expect(result).toEqual({
      success: true,
      changed: true,
      previousOrder: 1,
      newOrder: 0,
    });
    expect(persistOrder).toHaveBeenCalledTimes(1);
    expect(persistOrder).toHaveBeenCalledWith("alpha", 1);
  });

  it("restores successful writes if a later reorder update fails", async () => {
    const persistOrder = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: "XX000" } })
      .mockResolvedValueOnce({ error: null });

    const result = await moveOrderedContent(
      [
        { id: "alpha", display_order: 0 },
        { id: "beta", display_order: 1 },
        { id: "gamma", display_order: 2 },
      ],
      "gamma",
      "up",
      persistOrder
    );

    expect(result).toEqual({
      success: false,
      error: "The order could not be saved. The original order was restored.",
    });
    expect(persistOrder).toHaveBeenLastCalledWith("gamma", 2);
  });
});
