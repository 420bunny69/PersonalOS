import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminAction, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({ requireAdminAction }));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import {
  publishDraftAppearance,
  revertDraftAppearance,
  saveDraftSiteSettings,
  saveDraftTheme,
} from "@/app/admin/appearance/actions";
import { appearancePresets } from "@/lib/validation/admin-appearance";

function makeSession() {
  const preset = appearancePresets[0].theme;
  const themeQuery = {
    update: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: {
        id: "theme-draft",
        slug: "default",
        stage: "draft",
        name: preset.name,
        is_preset: true,
        default_mode: preset.default_mode,
        light_tokens: preset.light_tokens,
        dark_tokens: preset.dark_tokens,
        typography: preset.typography,
        layout_tokens: preset.layout_tokens,
        created_at: "",
        updated_at: "",
      },
      error: null,
    }),
  };
  const settingsQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: {
        id: "settings-draft",
        stage: "draft",
        site_title: "Portfolio",
        site_description: "Description",
        favicon_media_id: null,
        og_image_media_id: null,
        active_theme_slug: "default",
        footer_text: null,
        github_username: null,
        analytics_enabled: true,
        contact_enabled: true,
        seo_metadata: {},
        created_at: "",
        updated_at: "",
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
      from: vi.fn((table: string) => {
        if (table === "admin_audit_logs") return auditQuery;
        if (table === "site_settings") return settingsQuery;
        return themeQuery;
      }),
      rpc: vi.fn().mockResolvedValue({ error: null }),
    },
  };
  return { session, themeQuery, auditQuery };
}

describe("admin appearance actions", () => {
  beforeEach(() => {
    requireAdminAction.mockReset();
    requireAdminAction.mockRejectedValue(new Error("Admin access required."));
    revalidatePath.mockReset();
    revalidateTag.mockReset();
  });

  it("checks admin authorization before validating or mutating every action", async () => {
    const actions = [
      saveDraftTheme({}),
      saveDraftSiteSettings({}),
      publishDraftAppearance({ unexpected: true }),
      revertDraftAppearance({ unexpected: true }),
    ];

    await expect(Promise.all(actions)).rejects.toThrow("Admin access required.");
    expect(requireAdminAction).toHaveBeenCalledTimes(actions.length);
  });

  it.each([
    "url(https://attacker.example)",
    "expression(alert(1))",
    "#fff; --background: url(x)",
    "rgb(0, 0, 0) } body {",
  ])("rejects malicious theme token %s without writing", async (color) => {
    const { session, themeQuery } = makeSession();
    requireAdminAction.mockResolvedValue(session);

    const result = await saveDraftTheme({
      ...appearancePresets[0].theme,
      light_tokens: {
        ...appearancePresets[0].theme.light_tokens,
        background: color,
      },
    });

    expect(result.success).toBe(false);
    expect(themeQuery.update).not.toHaveBeenCalled();
  });

  it("publishes via both existing RPCs, audits, and revalidates public content", async () => {
    const { session, auditQuery } = makeSession();
    requireAdminAction.mockResolvedValue(session);

    const result = await publishDraftAppearance({});

    expect(result).toEqual({ success: true });
    expect(session.supabase.rpc).toHaveBeenNthCalledWith(1, "publish_theme", {
      p_slug: "default",
    });
    expect(session.supabase.rpc).toHaveBeenNthCalledWith(
      2,
      "publish_site_config"
    );
    expect(auditQuery.insert).toHaveBeenCalledTimes(2);
    expect(revalidateTag).toHaveBeenCalledWith("portfolio:published", {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/preview");
  });

  it("revalidates when the theme publishes but the site settings RPC fails", async () => {
    const { session } = makeSession();
    session.supabase.rpc
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: "XX000" } });
    requireAdminAction.mockResolvedValue(session);

    const result = await publishDraftAppearance({});

    expect(result).toEqual({
      success: false,
      error:
        "The theme was published, but site settings were not. Check the draft settings and try again.",
    });
    expect(revalidateTag).toHaveBeenCalledWith("portfolio:published", {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
});
