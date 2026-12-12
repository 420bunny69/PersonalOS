import type { CSSProperties } from "react";
import { z } from "zod";
import type { Tables } from "@/lib/supabase/types";

const cssColor = z
  .string()
  .max(80)
  .regex(
    /^(#[0-9a-f]{3,8}|oklch\([\d.%\s/]+\)|rgb\([\d.%\s/]+\)|rgba\([\d.%\s/]+\)|hsl\([\d.%\s/]+\)|hsla\([\d.%\s/]+\))$/i
  );

const allowedTokens = new Set([
  "background",
  "foreground",
  "card",
  "card-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "border",
  "ring",
]);

export function getThemeStyle(
  theme: Tables<"themes"> | null
): CSSProperties & Record<`--${string}`, string> {
  const style: CSSProperties & Record<`--${string}`, string> = {};
  if (!theme) return style;

  const parsed = z.record(z.string(), z.unknown()).safeParse(theme.light_tokens);
  if (!parsed.success) {
    console.warn(`[Theme] Invalid light tokens for "${theme.slug}" — ignored.`);
    return style;
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    const token = key.replace(/^--/, "");
    if (!allowedTokens.has(token)) continue;
    const color = cssColor.safeParse(value);
    if (color.success) style[`--${token}`] = color.data;
  }
  return style;
}
