import type { CSSProperties } from "react";
import {
  themeColorsSchema,
  themeLayoutSchema,
  themeTypographySchema,
} from "@/lib/validation/admin-appearance";
import type { Tables } from "@/lib/supabase/types";

const fontFamilies = {
  Geist: "var(--font-geist-sans), sans-serif",
  "Geist Mono": "var(--font-geist-mono), monospace",
  Arial: "Arial, sans-serif",
  Georgia: "Georgia, serif",
  "system-ui": "system-ui, sans-serif",
} as const;

export function getThemeStyle(
  theme: Tables<"themes"> | null
): CSSProperties & Record<`--${string}`, string> {
  const style: CSSProperties & Record<`--${string}`, string> = {};
  if (!theme) return style;

  for (const [mode, tokens] of [
    ["light", theme.light_tokens],
    ["dark", theme.dark_tokens],
  ] as const) {
    const parsed = themeColorsSchema.safeParse(tokens);
    if (!parsed.success) {
      console.warn(
        `[Theme] Invalid ${mode} tokens for "${theme.slug}" — ignored.`
      );
      continue;
    }

    for (const [key, value] of Object.entries(parsed.data)) {
      if (value) style[`--theme-${mode}-${key}`] = value;
    }
  }

  const typography = themeTypographySchema.safeParse(theme.typography);
  if (typography.success) {
    style["--theme-font-sans"] = fontFamilies[typography.data.sans];
    style["--theme-font-mono"] = fontFamilies[typography.data.mono];
  } else {
    console.warn(`[Theme] Invalid typography for "${theme.slug}" — ignored.`);
  }

  const layout = themeLayoutSchema.safeParse(theme.layout_tokens);
  if (layout.success) {
    style["--radius"] = layout.data.radius;
    style["--spacing"] = layout.data.spacing;
  } else {
    console.warn(`[Theme] Invalid layout tokens for "${theme.slug}" — ignored.`);
  }

  return style;
}
