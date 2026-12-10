import { describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { cn } from "@/lib/utils";

describe("Phase 1 foundation", () => {
  it("GET /api/health returns 200 ok payload", async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      status: string;
      service: string;
      timestamp: string;
    };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("personalos");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it("cn merges Tailwind classes cleanly", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
