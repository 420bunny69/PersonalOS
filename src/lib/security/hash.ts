import "server-only";
import { createHmac } from "node:crypto";

export function hashWithServerSecret(value: string): string {
  const secret = process.env.HASH_SECRET_SALT;
  if (!secret) {
    throw new Error("HASH_SECRET_SALT is not configured.");
  }

  return createHmac("sha256", secret).update(value).digest("hex");
}
