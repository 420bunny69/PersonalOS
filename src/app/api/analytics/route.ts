import { createAdminClient } from "@/lib/supabase/admin";
import { hashWithServerSecret } from "@/lib/security/hash";
import { hasSameOrigin, readJsonBody } from "@/lib/security/public-api";
import {
  checkRateLimit,
  getRequestAddress,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { analyticsEventSchema } from "@/lib/validation/public-api";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  let rateLimit;
  try {
    rateLimit = await checkRateLimit("analytics", getRequestAddress(request));
  } catch (error) {
    console.error("[api/analytics] Shared rate-limit check failed", {
      reason:
        error instanceof RateLimitUnavailableError
          ? error.message
          : "The shared store could not be reached.",
    });
    return Response.json(
      { error: "Analytics service is temporarily unavailable." },
      { status: 503 }
    );
  }

  if (!rateLimit.success) {
    const retryAfter = Math.max(
      1,
      Math.ceil((rateLimit.reset - Date.now()) / 1000)
    );
    return Response.json(
      { error: "Too many analytics events. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const body = await readJsonBody(request);
  if ("response" in body) return body.response;

  const parsed = analyticsEventSchema.safeParse(body.data);
  if (!parsed.success) {
    return Response.json(
      { error: "Analytics event is invalid.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  let sessionHash: string | null = null;
  if (parsed.data.session_id) {
    try {
      sessionHash = hashWithServerSecret(parsed.data.session_id);
    } catch (error) {
      console.error("[api/analytics] Hash secret is unavailable", {
        reason:
          error instanceof Error
            ? error.message
            : "Unknown configuration error.",
      });
      return Response.json(
        { error: "Analytics service is temporarily unavailable." },
        { status: 503 }
      );
    }
  }

  const { error } = await createAdminClient()
    .from("analytics_events")
    .insert({
      event_type: parsed.data.event_type,
      path: parsed.data.path,
      entity_id: parsed.data.entity_id ?? null,
      referrer: parsed.data.referrer ?? null,
      session_hash: sessionHash,
      metadata: parsed.data.metadata,
    });

  if (error) {
    console.error("[api/analytics] Event insert failed", { code: error.code });
    return Response.json(
      { error: "The analytics event could not be recorded." },
      { status: 500 }
    );
  }

  return Response.json({ ok: true }, { status: 201 });
}
