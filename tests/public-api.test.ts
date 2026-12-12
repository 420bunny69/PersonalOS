import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCheckRateLimit,
  mockCreateAdminClient,
  mockFrom,
  mockHash,
  mockInsert,
} = vi.hoisted(() => ({
  mockCheckRateLimit: vi.fn(),
  mockCreateAdminClient: vi.fn(),
  mockFrom: vi.fn(),
  mockHash: vi.fn(),
  mockInsert: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));
vi.mock("@/lib/security/hash", () => ({
  hashWithServerSecret: mockHash,
}));
vi.mock("@/lib/security/rate-limit", () => ({
  checkRateLimit: mockCheckRateLimit,
  getRequestAddress: () => "203.0.113.7",
  RateLimitUnavailableError: class RateLimitUnavailableError extends Error {},
}));

import { POST as postAnalytics } from "@/app/api/analytics/route";
import { POST as postContact } from "@/app/api/contact/route";

const contactPayload = {
  name: "Test Sender",
  email: "sender@example.com",
  subject: "Hello",
  message: "A valid test message for the portfolio.",
  website: "",
};

function request(path: string, payload: unknown) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      "x-real-ip": "203.0.113.7",
    },
    body: JSON.stringify(payload),
  });
}

describe("public write APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      success: true,
      reset: Date.now() + 60_000,
    });
    mockCreateAdminClient.mockReturnValue({ from: mockFrom });
    mockFrom.mockReturnValue({ insert: mockInsert });
    mockInsert.mockResolvedValue({ error: null });
    mockHash.mockReturnValue("hmac-value");
  });

  it("validates and stores contact messages with a hashed IP", async () => {
    const response = await postContact(
      request("/api/contact", contactPayload)
    );

    expect(response.status).toBe(201);
    expect(mockCheckRateLimit).toHaveBeenCalledWith(
      "contact",
      "203.0.113.7"
    );
    expect(mockFrom).toHaveBeenCalledWith("contact_messages");
    expect(mockInsert).toHaveBeenCalledWith({
      sender_name: "Test Sender",
      sender_email: "sender@example.com",
      subject: "Hello",
      message: "A valid test message for the portfolio.",
      ip_hash: "hmac-value",
    });
    expect(mockHash).toHaveBeenCalledWith("203.0.113.7");
  });

  it("rejects a filled contact honeypot without inserting", async () => {
    const response = await postContact(
      request("/api/contact", { ...contactPayload, website: "bot-filled" })
    );

    expect(response.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("rejects invalid contact data and disallowed origins", async () => {
    const invalidBody = await postContact(
      request("/api/contact", { ...contactPayload, email: "not-an-email" })
    );
    expect(invalidBody.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();

    mockCheckRateLimit.mockClear();
    const response = await postContact(
      new Request("http://localhost:3000/api/contact", {
        method: "POST",
        headers: { Origin: "https://attacker.example" },
        body: JSON.stringify(contactPayload),
      })
    );
    expect(response.status).toBe(403);
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when the shared limiter denies a request", async () => {
    mockCheckRateLimit.mockResolvedValueOnce({
      success: false,
      reset: Date.now() + 30_000,
    });
    const response = await postContact(
      request("/api/contact", contactPayload)
    );

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("fails closed when the shared store is unavailable", async () => {
    mockCheckRateLimit.mockRejectedValueOnce(new Error("Redis unavailable"));
    const response = await postAnalytics(
      request("/api/analytics", {
        event_type: "page_view",
        path: "/",
      })
    );

    expect(response.status).toBe(503);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("stores validated analytics with a hashed session identifier", async () => {
    const response = await postAnalytics(
      request("/api/analytics", {
        event_type: "project_view",
        path: "/projects/example",
        session_id: "session-example",
        metadata: { source: "portfolio" },
      })
    );

    expect(response.status).toBe(201);
    expect(mockCheckRateLimit).toHaveBeenCalledWith(
      "analytics",
      "203.0.113.7"
    );
    expect(mockFrom).toHaveBeenCalledWith("analytics_events");
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "project_view",
      path: "/projects/example",
      entity_id: null,
      referrer: null,
      session_hash: "hmac-value",
      metadata: { source: "portfolio" },
    });
    expect(mockHash).toHaveBeenCalledWith("session-example");
  });

  it("rejects analytics payloads that do not match the event schema", async () => {
    const response = await postAnalytics(
      request("/api/analytics", {
        event_type: "unknown_event",
        path: "not-a-path",
        session_id: "session-example",
      })
    );

    expect(response.status).toBe(400);
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
