import { beforeEach, describe, expect, it, vi } from "vitest";

const { createAdminClient, connection, from, createSignedUrl } = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  connection: vi.fn(),
  from: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));
vi.mock("next/server", () => ({ connection }));

import { GET } from "@/app/api/resume/download/route";

function queryFor(table: string) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(async () => {
      if (table === "resume_assets") {
        return {
          data: {
            id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
            media_asset_id: "2ca7952f-7917-4a14-9e45-018e7494fbc2",
          },
          error: null,
        };
      }
      return {
        data: {
          storage_bucket: "portfolio-private",
          storage_path: "resumes/file.pdf",
          file_name: "resume.pdf",
          mime_type: "application/pdf",
          category: "resume",
          is_public: false,
        },
        error: null,
      };
    }),
  };
  return query;
}

describe("public resume download route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    connection.mockResolvedValue(undefined);
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://storage.example/signed-resume" },
      error: null,
    });
    from.mockImplementation((table: string) => queryFor(table));
    createAdminClient.mockReturnValue({
      from,
      storage: {
        from: vi.fn(() => ({ createSignedUrl })),
      },
    });
  });

  it("redirects to a fresh short-lived URL for the active private PDF", async () => {
    const response = await GET();

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://storage.example/signed-resume"
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(createSignedUrl).toHaveBeenCalledWith("resumes/file.pdf", 60, {
      download: "resume.pdf",
    });
  });

  it("does not sign a file if its metadata is public or not a PDF", async () => {
    from.mockImplementation((table: string) => {
      const query = queryFor(table);
      if (table === "media_assets") {
        query.maybeSingle.mockResolvedValue({
          data: {
            storage_bucket: "portfolio-public",
            storage_path: "resume.pdf",
            file_name: "resume.pdf",
            mime_type: "application/pdf",
            category: "resume",
            is_public: true,
          },
          error: null,
        });
      }
      return query;
    });

    const response = await GET();

    expect(response.status).toBe(503);
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
});
