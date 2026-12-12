import { createAdminClient } from "@/lib/supabase/admin";
import { hashWithServerSecret } from "@/lib/security/hash";
import { hasSameOrigin, readJsonBody } from "@/lib/security/public-api";
import {
  checkRateLimit,
  getRequestAddress,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { contactSubmissionSchema } from "@/lib/validation/public-api";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  let rateLimit;
  try {
    rateLimit = await checkRateLimit("contact", getRequestAddress(request));
  } catch (error) {
    console.error("[api/contact] Shared rate-limit check failed", {
      reason:
        error instanceof RateLimitUnavailableError
          ? error.message
          : "The shared store could not be reached.",
    });
    return Response.json(
      { error: "Contact service is temporarily unavailable." },
      { status: 503 }
    );
  }

  if (!rateLimit.success) {
    const retryAfter = Math.max(
      1,
      Math.ceil((rateLimit.reset - Date.now()) / 1000)
    );
    return Response.json(
      { error: "Too many contact submissions. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const body = await readJsonBody(request);
  if ("response" in body) return body.response;

  const parsed = contactSubmissionSchema.safeParse(body.data);
  if (!parsed.success) {
    return Response.json(
      { error: "Contact details are invalid.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  if (parsed.data.website) {
    return Response.json(
      { error: "The contact submission could not be accepted." },
      { status: 400 }
    );
  }

  let ipHash: string;
  try {
    ipHash = hashWithServerSecret(getRequestAddress(request));
  } catch (error) {
    console.error("[api/contact] Hash secret is unavailable", {
      reason: error instanceof Error ? error.message : "Unknown configuration error.",
    });
    return Response.json(
      { error: "Contact service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const { error } = await createAdminClient()
    .from("contact_messages")
    .insert({
      sender_name: parsed.data.name,
      sender_email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      ip_hash: ipHash,
    });

  if (error) {
    console.error("[api/contact] Message insert failed", { code: error.code });
    return Response.json(
      { error: "Your message could not be saved. Please try again later." },
      { status: 500 }
    );
  }

  return Response.json({ ok: true }, { status: 201 });
}
