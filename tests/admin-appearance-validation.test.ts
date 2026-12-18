import { describe, expect, it } from "vitest";
import {
  appearancePresets,
  cssColorSchema,
  getContrastWarnings,
  themeEditorSchema,
} from "@/lib/validation/admin-appearance";

describe("appearance validation", () => {
  it.each([
    "#abc",
    "#abcdef",
    "rgb(12, 34, 56)",
    "rgba(12, 34, 56, 0.5)",
    "hsl(210, 40%, 50%)",
    "oklch(55% 0.12 240)",
  ])(
    "accepts supported CSS color %s",
    (color) => {
      expect(cssColorSchema.safeParse(color).success).toBe(true);
    }
  );

  it.each([
    "url(https://attacker.example/x)",
    "expression(alert(1))",
    "#fff; color: red",
    "rgb(1, 2, 3) } body {",
    "rgb(300, 0, 0)",
    "rgba(0, 0, 0)",
    "hsl(30, 120%, 50%)",
    "oklch(50% 0.6 20)",
  ])("rejects unsafe or invalid CSS color %s", (color) => {
    expect(cssColorSchema.safeParse(color).success).toBe(false);
  });

  it("rejects unknown token names, unapproved fonts, and unbounded dimensions", () => {
    const theme = appearancePresets[0].theme;
    expect(
      themeEditorSchema.safeParse({
        ...theme,
        light_tokens: { ...theme.light_tokens, background: "url(x)" },
      }).success
    ).toBe(false);
    expect(
      themeEditorSchema.safeParse({
        ...theme,
        typography: { ...theme.typography, sans: "Comic Sans MS" },
      }).success
    ).toBe(false);
    expect(
      themeEditorSchema.safeParse({
        ...theme,
        layout_tokens: { ...theme.layout_tokens, radius: "1000px" },
      }).success
    ).toBe(false);
    expect(
      themeEditorSchema.safeParse({
        ...theme,
        light_tokens: { ...theme.light_tokens, unexpected: "#fff" },
      }).success
    ).toBe(false);
  });

  it("reports text and surface pairs below WCAG AA contrast", () => {
    const theme = appearancePresets[0].theme;
    const warnings = getContrastWarnings({
      ...theme,
      light_tokens: {
        ...theme.light_tokens,
        background: "#ffffff",
        foreground: "#aaaaaa",
      },
    });

    expect(
      warnings.some((warning) =>
        warning.includes("Light foreground on background contrast")
      )
    ).toBe(true);
  });
});
