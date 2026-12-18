import { z } from "zod";

export const themeColorKeys = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
] as const;

const numeric = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const alpha = String.raw`(?:0|1|0?\.\d+|(?:100|[1-9]?\d)%)`;
const hexColorPattern = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const rgbColorPattern = new RegExp(
  String.raw`^(?:rgb\(\s*(?:${numeric}%?\s*,\s*){2}${numeric}%?\s*\)|rgba\(\s*(?:${numeric}%?\s*,\s*){2}${numeric}%?\s*,\s*${alpha}\s*\))$`,
  "i"
);
const hslColorPattern = new RegExp(
  String.raw`^(?:hsl\(\s*${numeric}(?:deg)?\s*,\s*${numeric}%\s*,\s*${numeric}%\s*\)|hsla\(\s*${numeric}(?:deg)?\s*,\s*${numeric}%\s*,\s*${numeric}%\s*,\s*${alpha}\s*\))$`,
  "i"
);
const oklchColorPattern = new RegExp(
  String.raw`^oklch\(\s*(?:${numeric}%?)\s+${numeric}\s+${numeric}(?:deg)?(?:\s*\/\s*${alpha})?\s*\)$`,
  "i"
);

function parseAlpha(value: string | undefined): number {
  if (!value) return 1;
  const parsed = Number.parseFloat(value);
  return value.endsWith("%") ? parsed / 100 : parsed;
}

type ParsedColor = { red: number; green: number; blue: number; alpha: number };

function toRgbColor(value: string): ParsedColor | null {
  if (hexColorPattern.test(value)) {
    const digits = value.slice(1);
    const expanded =
      digits.length <= 4
        ? [...digits].map((digit) => `${digit}${digit}`).join("")
        : digits;
    return {
      red: Number.parseInt(expanded.slice(0, 2), 16) / 255,
      green: Number.parseInt(expanded.slice(2, 4), 16) / 255,
      blue: Number.parseInt(expanded.slice(4, 6), 16) / 255,
      alpha: expanded.length === 8 ? Number.parseInt(expanded.slice(6), 16) / 255 : 1,
    };
  }

  const rgb = value.match(
    /^rgba?\(\s*([0-9.]+%?)\s*,\s*([0-9.]+%?)\s*,\s*([0-9.]+%?)(?:\s*,\s*([0-9.]+%?))?\s*\)$/i
  );
  if (rgb) {
    const channels = rgb.slice(1, 4).map((channel) => {
      const parsed = Number.parseFloat(channel);
      return channel.endsWith("%") ? parsed / 100 : parsed / 255;
    });
    if (
      channels.some((channel) => !Number.isFinite(channel) || channel < 0 || channel > 1)
    ) {
      return null;
    }
    return {
      red: channels[0],
      green: channels[1],
      blue: channels[2],
      alpha: parseAlpha(rgb[4]),
    };
  }

  const hsl = value.match(
    /^hsla?\(\s*([0-9.]+)(?:deg)?\s*,\s*([0-9.]+)%\s*,\s*([0-9.]+)%(?:\s*,\s*([0-9.]+%?))?\s*\)$/i
  );
  if (hsl) {
    const hue = Number.parseFloat(hsl[1]);
    const saturation = Number.parseFloat(hsl[2]) / 100;
    const lightness = Number.parseFloat(hsl[3]) / 100;
    if (
      hue < 0 ||
      hue > 360 ||
      saturation < 0 ||
      saturation > 1 ||
      lightness < 0 ||
      lightness > 1
    ) {
      return null;
    }
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const huePart = hue / 60;
    const second = chroma * (1 - Math.abs((huePart % 2) - 1));
    const [red, green, blue] =
      huePart < 1
        ? [chroma, second, 0]
        : huePart < 2
          ? [second, chroma, 0]
          : huePart < 3
            ? [0, chroma, second]
            : huePart < 4
              ? [0, second, chroma]
              : huePart < 5
                ? [second, 0, chroma]
                : [chroma, 0, second];
    const offset = lightness - chroma / 2;
    return {
      red: red + offset,
      green: green + offset,
      blue: blue + offset,
      alpha: parseAlpha(hsl[4]),
    };
  }

  const oklch = value.match(
    /^oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+)(?:deg)?(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i
  );
  if (oklch) {
    const lightnessValue = Number.parseFloat(oklch[1]);
    const lightness = oklch[1].endsWith("%")
      ? lightnessValue / 100
      : lightnessValue;
    const chroma = Number.parseFloat(oklch[2]);
    const hue = (Number.parseFloat(oklch[3]) * Math.PI) / 180;
    if (lightness < 0 || lightness > 1 || chroma < 0 || chroma > 0.5) {
      return null;
    }

    const a = chroma * Math.cos(hue);
    const b = chroma * Math.sin(hue);
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const linear = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    const channels = linear.map((channel) => {
      const bounded = Math.min(1, Math.max(0, channel));
      return bounded <= 0.0031308
        ? 12.92 * bounded
        : 1.055 * bounded ** (1 / 2.4) - 0.055;
    });
    return {
      red: channels[0],
      green: channels[1],
      blue: channels[2],
      alpha: parseAlpha(oklch[4]),
    };
  }

  return null;
}

export const cssColorSchema = z
  .string()
  .max(80)
  .refine(
    (value) =>
      (hexColorPattern.test(value) ||
        rgbColorPattern.test(value) ||
        hslColorPattern.test(value) ||
        oklchColorPattern.test(value)) &&
      toRgbColor(value) !== null,
    {
    message: "Use a valid hex, rgb, hsl, or oklch color.",
    }
  );

export const themeColorsSchema = z
  .object(
    Object.fromEntries(
      themeColorKeys.map((key) => [key, cssColorSchema.optional()])
    ) as Record<(typeof themeColorKeys)[number], z.ZodOptional<typeof cssColorSchema>>
  )
  .strict();

const allowedFonts = [
  "Geist",
  "Geist Mono",
  "Arial",
  "Georgia",
  "system-ui",
] as const;

export const themeTypographySchema = z
  .object({
    sans: z.enum(allowedFonts),
    mono: z.enum(allowedFonts),
    scale: z.literal("default").default("default"),
  })
  .strict();

function dimensionSchema(minPixels: number, maxPixels: number) {
  return z
    .string()
    .regex(/^(?:0|(?:\d+(?:\.\d+)?|\.\d+))(?:px|rem)$/)
    .refine((value) => {
      const amount = Number.parseFloat(value);
      const pixels = value.endsWith("rem") ? amount * 16 : amount;
      return pixels >= minPixels && pixels <= maxPixels;
    }, "Value is outside the supported range.");
}

export const themeLayoutSchema = z
  .object({
    radius: dimensionSchema(0, 32).default("0.75rem"),
    spacing: dimensionSchema(2, 8).default("0.25rem"),
    maxWidth: dimensionSchema(640, 1600).default("72rem"),
    cardStyle: z.enum(["bordered", "elevated", "flat"]).default("bordered"),
  })
  .strict();

export const themeEditorSchema = z
  .object({
    default_mode: z.enum(["light", "dark", "system"]),
    name: z.string().trim().min(1).max(80),
    light_tokens: themeColorsSchema,
    dark_tokens: themeColorsSchema,
    typography: themeTypographySchema,
    layout_tokens: themeLayoutSchema,
  })
  .strict();

export const siteSettingsEditorSchema = z
  .object({
    site_title: z.string().trim().min(1).max(120),
    site_description: z.string().trim().max(320),
    favicon_media_id: z.string().uuid().nullable(),
    og_image_media_id: z.string().uuid().nullable(),
    footer_text: z.string().trim().max(500),
    seo_metadata: z
      .object({
        keywords: z.array(z.string().trim().min(1).max(60)).max(20),
        canonical_url: z
          .string()
          .max(2048)
          .url()
          .refine((value) => value.startsWith("https://"))
          .nullable(),
        no_index: z.boolean(),
      })
      .strict(),
  })
  .strict();

export type ThemeEditorValues = z.infer<typeof themeEditorSchema>;
export type SiteSettingsEditorValues = z.infer<typeof siteSettingsEditorSchema>;

export const appearancePresets: Array<{
  id: string;
  theme: ThemeEditorValues;
}> = [
  {
    id: "minimal-slate",
    theme: {
      name: "Minimal Slate",
      default_mode: "system",
      light_tokens: {
        background: "#ffffff",
        foreground: "#09090b",
        card: "#ffffff",
        "card-foreground": "#09090b",
        primary: "#18181b",
        "primary-foreground": "#fafafa",
        muted: "#f4f4f5",
        "muted-foreground": "#71717a",
        border: "#e4e4e7",
      },
      dark_tokens: {
        background: "#09090b",
        foreground: "#fafafa",
        card: "#18181b",
        "card-foreground": "#fafafa",
        primary: "#fafafa",
        "primary-foreground": "#18181b",
        muted: "#27272a",
        "muted-foreground": "#a1a1aa",
        border: "#3f3f46",
      },
      typography: { sans: "Geist", mono: "Geist Mono", scale: "default" },
      layout_tokens: {
        radius: "0.75rem",
        spacing: "0.25rem",
        maxWidth: "72rem",
        cardStyle: "bordered",
      },
    },
  },
  {
    id: "ocean",
    theme: {
      name: "Ocean",
      default_mode: "system",
      light_tokens: {
        background: "#f0f9ff",
        foreground: "#0c1a2b",
        card: "#ffffff",
        "card-foreground": "#0c1a2b",
        primary: "#0369a1",
        "primary-foreground": "#ffffff",
        muted: "#e0f2fe",
        "muted-foreground": "#075985",
        border: "#bae6fd",
      },
      dark_tokens: {
        background: "#071a2b",
        foreground: "#e0f2fe",
        card: "#0c2438",
        "card-foreground": "#e0f2fe",
        primary: "#38bdf8",
        "primary-foreground": "#082f49",
        muted: "#12334c",
        "muted-foreground": "#bae6fd",
        border: "#1e4968",
      },
      typography: { sans: "system-ui", mono: "Geist Mono", scale: "default" },
      layout_tokens: {
        radius: "1rem",
        spacing: "0.25rem",
        maxWidth: "72rem",
        cardStyle: "bordered",
      },
    },
  },
  {
    id: "warm-paper",
    theme: {
      name: "Warm Paper",
      default_mode: "light",
      light_tokens: {
        background: "#fffaf0",
        foreground: "#292524",
        card: "#ffffff",
        "card-foreground": "#292524",
        primary: "#9a3412",
        "primary-foreground": "#ffffff",
        muted: "#f5eee2",
        "muted-foreground": "#57534e",
        border: "#e7d9c6",
      },
      dark_tokens: {
        background: "#1c1917",
        foreground: "#f5eee2",
        card: "#292524",
        "card-foreground": "#f5eee2",
        primary: "#fdba74",
        "primary-foreground": "#292524",
        muted: "#44403c",
        "muted-foreground": "#d6d3d1",
        border: "#57534e",
      },
      typography: { sans: "Georgia", mono: "Geist Mono", scale: "default" },
      layout_tokens: {
        radius: "0.5rem",
        spacing: "0.25rem",
        maxWidth: "72rem",
        cardStyle: "bordered",
      },
    },
  },
];

const lightFallbacks: Record<(typeof themeColorKeys)[number], string> = {
  background: "#ffffff",
  foreground: "#09090b",
  card: "#ffffff",
  "card-foreground": "#09090b",
  popover: "#ffffff",
  "popover-foreground": "#09090b",
  primary: "#18181b",
  "primary-foreground": "#fafafa",
  secondary: "#f4f4f5",
  "secondary-foreground": "#18181b",
  muted: "#f4f4f5",
  "muted-foreground": "#71717a",
  accent: "#f4f4f5",
  "accent-foreground": "#18181b",
  destructive: "#dc2626",
  border: "#e4e4e7",
  input: "#e4e4e7",
  ring: "#a1a1aa",
};

const darkFallbacks: Record<(typeof themeColorKeys)[number], string> = {
  background: "#09090b",
  foreground: "#fafafa",
  card: "#18181b",
  "card-foreground": "#fafafa",
  popover: "#18181b",
  "popover-foreground": "#fafafa",
  primary: "#fafafa",
  "primary-foreground": "#18181b",
  secondary: "#27272a",
  "secondary-foreground": "#fafafa",
  muted: "#27272a",
  "muted-foreground": "#a1a1aa",
  accent: "#27272a",
  "accent-foreground": "#fafafa",
  destructive: "#ef4444",
  border: "#3f3f46",
  input: "#3f3f46",
  ring: "#71717a",
};

function composite(color: ParsedColor, background: ParsedColor): ParsedColor {
  return {
    red: color.red * color.alpha + background.red * (1 - color.alpha),
    green: color.green * color.alpha + background.green * (1 - color.alpha),
    blue: color.blue * color.alpha + background.blue * (1 - color.alpha),
    alpha: 1,
  };
}

function relativeLuminance(color: ParsedColor): number {
  const channels = [color.red, color.green, color.blue].map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground: string, background: string): number | null {
  const parsedBackground = toRgbColor(background);
  const parsedForeground = toRgbColor(foreground);
  if (!parsedBackground || !parsedForeground) return null;
  const opaqueBackground = composite(
    parsedBackground,
    { red: 1, green: 1, blue: 1, alpha: 1 }
  );
  const opaqueForeground = composite(parsedForeground, opaqueBackground);
  const luminances = [
    relativeLuminance(opaqueForeground),
    relativeLuminance(opaqueBackground),
  ].sort((a, b) => b - a);
  return (luminances[0] + 0.05) / (luminances[1] + 0.05);
}

const contrastPairs = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
] as const;

export function getContrastWarnings(
  theme: Pick<ThemeEditorValues, "light_tokens" | "dark_tokens">
): string[] {
  const warnings: string[] = [];
  for (const [mode, tokens, fallbacks] of [
    ["Light", theme.light_tokens, lightFallbacks],
    ["Dark", theme.dark_tokens, darkFallbacks],
  ] as const) {
    for (const [textKey, backgroundKey] of contrastPairs) {
      const ratio = contrastRatio(
        tokens[textKey] ?? fallbacks[textKey],
        tokens[backgroundKey] ?? fallbacks[backgroundKey]
      );
      if (ratio !== null && ratio < 4.5) {
        warnings.push(
          `${mode} ${textKey} on ${backgroundKey} contrast is ${ratio.toFixed(2)}:1; WCAG AA requires at least 4.5:1.`
        );
      }
    }
  }
  return warnings;
}
