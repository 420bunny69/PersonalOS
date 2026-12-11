import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  MAX_UPLOAD_SIZE_BYTES,
  validateUploadFile,
} from "@/lib/security/upload";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
  })),
}));

describe("Upload security validation", () => {
  it("accepts allowed MIME types within 5 MB", () => {
    for (const mime of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ]) {
      const res = validateUploadFile({ type: mime, size: 1024 });
      expect(res.valid).toBe(true);
    }
  });

  it("rejects image/svg+xml to prevent stored XSS", () => {
    const res = validateUploadFile({
      type: "image/svg+xml",
      size: 512,
      name: "evil.svg",
    });
    expect(res.valid).toBe(false);
    expect(res.error).toContain("Unsupported file type");
  });

  it("rejects files larger than 5 MB and empty files", () => {
    expect(
      validateUploadFile({ type: "image/png", size: MAX_UPLOAD_SIZE_BYTES + 1 })
        .valid
    ).toBe(false);
    expect(validateUploadFile({ type: "image/png", size: 0 }).valid).toBe(
      false
    );
  });
});

describe("requireAdmin & requireAdminAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  });

  it("rejects unauthenticated (anon) callers", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    const { requireAdmin, requireAdminAction, AdminAuthError } = await import(
      "@/lib/auth/require-admin"
    );

    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT:/admin/login");

    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await expect(requireAdminAction()).rejects.toMatchObject({
      name: AdminAuthError.name,
      statusCode: 401,
    });
  });

  it("rejects signed-in non-admin callers", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-non-admin", email: "user@example.com" } },
      error: null,
    });
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    });

    const { requireAdmin, requireAdminAction } = await import(
      "@/lib/auth/require-admin"
    );

    await expect(requireAdmin()).rejects.toThrow(
      "NEXT_REDIRECT:/admin/login?error=forbidden"
    );
    await expect(requireAdminAction()).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("allows authenticated admin present in public.admins", async () => {
    const adminRow = {
      user_id: "user-admin-1",
      email: "owner@example.com",
      role: "owner" as const,
      created_at: new Date().toISOString(),
    };
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-admin-1", email: "owner@example.com" } },
      error: null,
    });
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: adminRow, error: null }),
        }),
      }),
    });

    const { requireAdmin, requireAdminAction } = await import(
      "@/lib/auth/require-admin"
    );

    const session = await requireAdmin();
    expect(session.admin.email).toBe("owner@example.com");

    const actionSession = await requireAdminAction();
    expect(actionSession.user.id).toBe("user-admin-1");
  });
});

describe("proxy.ts route protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  });

  it("redirects unauthenticated /admin and /preview requests to /admin/login", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const { proxy } = await import("@/proxy");

    const adminRes = await proxy(
      new NextRequest("http://localhost:3000/admin")
    );
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/login?next=%2Fadmin"
    );

    const previewRes = await proxy(
      new NextRequest("http://localhost:3000/preview")
    );
    expect(previewRes.status).toBe(307);
    expect(previewRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/login?next=%2Fpreview"
    );
  });

  it("allows unauthenticated /admin/login and public routes", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const { proxy } = await import("@/proxy");

    const loginRes = await proxy(
      new NextRequest("http://localhost:3000/admin/login")
    );
    expect(loginRes.status).toBe(200);

    const homeRes = await proxy(new NextRequest("http://localhost:3000/"));
    expect(homeRes.status).toBe(200);
  });
});
