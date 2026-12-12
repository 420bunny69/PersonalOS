import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { hashWithServerSecret } from "./hash";

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("The shared rate-limit store is not configured.");
    this.name = "RateLimitUnavailableError";
  }
}

type RateLimitScope = "contact" | "analytics";

const policies = {
  contact: { requests: 5, window: "1 h" },
  analytics: { requests: 120, window: "1 m" },
} as const satisfies Record<
  RateLimitScope,
  { requests: number; window: `${number} ${string}` }
>;

let redis: Redis | undefined;
const limiters = new Map<RateLimitScope, Ratelimit>();

function getLimiter(scope: RateLimitScope): Ratelimit {
  const cached = limiters.get(scope);
  if (cached) return cached;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new RateLimitUnavailableError();
  }

  redis ??= new Redis({ url, token });
  const policy = policies[scope];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(policy.requests, policy.window),
    prefix: `personalos:${scope}`,
    analytics: false,
  });
  limiters.set(scope, limiter);
  return limiter;
}

export async function checkRateLimit(
  scope: RateLimitScope,
  address: string
) {
  const limiter = getLimiter(scope);
  return limiter.limit(hashWithServerSecret(address));
}

export function getRequestAddress(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwardedAddress = forwardedFor?.split(",")[0]?.trim();
  return firstForwardedAddress || "unknown";
}
