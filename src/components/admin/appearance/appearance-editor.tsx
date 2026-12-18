"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  publishDraftAppearance,
  revertDraftAppearance,
  saveDraftSiteSettings,
  saveDraftTheme,
} from "@/app/admin/appearance/actions";
import type { AppearanceActionResult } from "@/app/admin/appearance/actions";
import type { Tables } from "@/lib/supabase/types";
import {
  appearancePresets,
  getContrastWarnings,
  siteSettingsEditorSchema,
  themeEditorSchema,
  themeColorKeys,
  type SiteSettingsEditorValues,
  type ThemeEditorValues,
} from "@/lib/validation/admin-appearance";

type ThemeRow = Tables<"themes">;
type SettingsRow = Tables<"site_settings">;
type MediaChoice = { id: string; fileName: string; publicUrl: string };

const fieldClass =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const fontChoices = ["Geist", "Geist Mono", "Arial", "Georgia", "system-ui"] as const;

function isFontChoice(value: string): value is (typeof fontChoices)[number] {
  return fontChoices.some((font) => font === value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTheme(
  theme: ThemeRow | null
): { values: ThemeEditorValues; invalid: boolean } {
  if (theme) {
    const parsed = themeEditorSchema.safeParse({
      name: theme.name,
      default_mode: theme.default_mode,
      light_tokens: theme.light_tokens,
      dark_tokens: theme.dark_tokens,
      typography: theme.typography,
      layout_tokens: theme.layout_tokens,
    });
    if (parsed.success) return { values: parsed.data, invalid: false };
  }
  return {
    values: appearancePresets[0].theme,
    invalid: theme !== null,
  };
}

function readSettings(settings: SettingsRow | null): SiteSettingsEditorValues {
  const seo = isObject(settings?.seo_metadata) ? settings.seo_metadata : {};
  return {
    site_title: settings?.site_title ?? "Portfolio",
    site_description: settings?.site_description ?? "",
    favicon_media_id: settings?.favicon_media_id ?? null,
    og_image_media_id: settings?.og_image_media_id ?? null,
    footer_text: settings?.footer_text ?? "",
    seo_metadata: {
      keywords: Array.isArray(seo.keywords)
        ? seo.keywords.filter((keyword): keyword is string => typeof keyword === "string")
        : [],
      canonical_url:
        typeof seo.canonical_url === "string" ? seo.canonical_url : null,
      no_index: seo.no_index === true,
    },
  };
}

function storedSettingsAreInvalid(settings: SettingsRow | null): boolean {
  if (!settings) return false;
  const seo = isObject(settings.seo_metadata) ? settings.seo_metadata : {};
  const knownSeoKeys = new Set(["keywords", "canonical_url", "no_index"]);
  const hasUnknownSeoKey = Object.keys(seo).some(
    (key) => !knownSeoKeys.has(key)
  );
  return (
    hasUnknownSeoKey ||
    !siteSettingsEditorSchema.safeParse(readSettings(settings)).success
  );
}

function ColorTokenFields({
  mode,
  tokens,
  onChange,
}: {
  mode: "light" | "dark";
  tokens: ThemeEditorValues["light_tokens"];
  onChange: (tokens: ThemeEditorValues["light_tokens"]) => void;
}) {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-border p-4">
      <legend className="px-1 text-sm font-semibold capitalize">
        {mode} colors
      </legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {themeColorKeys.map((key) => (
          <label className="text-xs font-medium" key={key}>
            {key.replaceAll("-", " ")}
            <input
              autoComplete="off"
              className={fieldClass}
              maxLength={80}
              onChange={(event) =>
                onChange({ ...tokens, [key]: event.currentTarget.value })
              }
              spellCheck={false}
              value={tokens[key] ?? ""}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AppearanceEditor({
  draftTheme,
  publishedTheme,
  draftSettings,
  publishedSettings,
  mediaChoices,
}: {
  draftTheme: ThemeRow | null;
  publishedTheme: ThemeRow | null;
  draftSettings: SettingsRow | null;
  publishedSettings: SettingsRow | null;
  mediaChoices: MediaChoice[];
}) {
  const router = useRouter();
  const [initialTheme] = useState(() => readTheme(draftTheme));
  const [theme, setTheme] = useState(initialTheme.values);
  const [invalidDraftTheme, setInvalidDraftTheme] = useState(
    initialTheme.invalid
  );
  const [settings, setSettings] = useState(() => readSettings(draftSettings));
  const [keywords, setKeywords] = useState(
    () => readSettings(draftSettings).seo_metadata.keywords.join(", ")
  );
  const [invalidDraftSettings, setInvalidDraftSettings] = useState(() =>
    storedSettingsAreInvalid(draftSettings)
  );
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const warnings = getContrastWarnings(theme);

  function showResult(
    result: AppearanceActionResult,
    success: string,
    onSuccess?: () => void
  ) {
    if (!result.success) {
      setMessage(result.error);
      return;
    }
    setMessage(result.warning || success);
    onSuccess?.();
    router.refresh();
  }

  function runAction(
    action: () => Promise<AppearanceActionResult>,
    success: string,
    onSuccess?: () => void
  ) {
    setMessage("");
    startTransition(async () => {
      try {
        showResult(await action(), success, onSuccess);
      } catch {
        setMessage("The change could not be completed. Refresh and try again.");
      }
    });
  }

  function saveTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = themeEditorSchema.safeParse(theme);
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message || "Check the theme values.");
      return;
    }
    runAction(
      () => saveDraftTheme(parsed.data),
      "Draft theme saved.",
      () => setInvalidDraftTheme(false)
    );
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = siteSettingsEditorSchema.safeParse({
      ...settings,
      seo_metadata: {
        ...settings.seo_metadata,
        keywords: keywords
          .split(",")
          .map((keyword) => keyword.trim())
          .filter(Boolean),
        canonical_url: settings.seo_metadata.canonical_url || null,
      },
    });
    if (!parsed.success) {
      setMessage(
        parsed.error.issues[0]?.message || "Check the site settings and try again."
      );
      return;
    }
    runAction(
      () => saveDraftSiteSettings(parsed.data),
      "Draft site settings saved.",
      () => setInvalidDraftSettings(false)
    );
  }

  function choosePreset(presetId: string) {
    const preset = appearancePresets.find(({ id }) => id === presetId);
    if (preset) setTheme(preset.theme);
  }

  function updateMedia(
    key: "favicon_media_id" | "og_image_media_id",
    value: string
  ) {
    setSettings((current) => ({ ...current, [key]: value || null }));
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Edits stay in draft and appear in Preview. Publish to update the public
          site; revert restores both drafts from their published versions.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className="min-h-10 rounded-full border border-border px-5 text-sm font-semibold disabled:opacity-50"
            disabled={pending || !publishedTheme || !publishedSettings}
            onClick={() =>
              runAction(
                () => revertDraftAppearance({}),
                "Draft theme and site settings reverted."
              )
            }
            type="button"
          >
            Revert to published
          </button>
          <button
            className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            disabled={
              pending ||
              invalidDraftTheme ||
              invalidDraftSettings ||
              !draftTheme ||
              !draftSettings
            }
            onClick={() =>
              runAction(
                () => publishDraftAppearance({}),
                "Theme and site settings published."
              )
            }
            type="button"
          >
            Publish appearance
          </button>
        </div>
      </div>

      {message && (
        <p
          aria-live="polite"
          className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm"
          role="status"
        >
          {message}
        </p>
      )}

      {!draftTheme && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          No draft theme row exists. Restore the required theme seed row before
          editing appearance.
        </p>
      )}
      {!draftSettings && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          No draft site settings row exists. Restore the required settings seed
          row before editing appearance.
        </p>
      )}
      {invalidDraftTheme && (
        <p
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
          role="alert"
        >
          The stored draft theme contains invalid values. Safe preset values are
          shown; review and save a valid theme before publishing.
        </p>
      )}
      {invalidDraftSettings && (
        <p
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
          role="alert"
        >
          The stored draft site settings contain invalid SEO values. Review and
          save valid settings before publishing.
        </p>
      )}

      <form className="space-y-6 rounded-2xl border border-border bg-card p-4 sm:p-6" onSubmit={saveTheme}>
        <header>
          <p className="text-sm font-medium text-primary">Theme</p>
          <h2 className="mt-1 text-xl font-semibold">Colors and typography</h2>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Preset themes
            <select
              className={fieldClass}
              disabled={pending}
              onChange={(event) => choosePreset(event.currentTarget.value)}
              value=""
            >
              <option disabled value="">
                Choose a preset
              </option>
              {appearancePresets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.theme.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Theme name
            <input
              className={fieldClass}
              maxLength={80}
              onChange={(event) =>
                setTheme((current) => ({
                  ...current,
                  name: event.currentTarget.value,
                }))
              }
              required
              value={theme.name}
            />
          </label>
          <label className="text-sm font-medium">
            Default mode
            <select
              className={fieldClass}
              onChange={(event) => {
                const mode = event.currentTarget.value;
                if (mode !== "light" && mode !== "dark" && mode !== "system") {
                  return;
                }
                setTheme((current) => ({ ...current, default_mode: mode }));
              }}
              value={theme.default_mode}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Sans font
            <select
              className={fieldClass}
              onChange={(event) => {
                const sans = event.currentTarget.value;
                if (!isFontChoice(sans)) return;
                setTheme((current) => ({
                  ...current,
                  typography: { ...current.typography, sans },
                }));
              }}
              value={theme.typography.sans}
            >
              {fontChoices.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Monospace font
            <select
              className={fieldClass}
              onChange={(event) => {
                const mono = event.currentTarget.value;
                if (!isFontChoice(mono)) return;
                setTheme((current) => ({
                  ...current,
                  typography: { ...current.typography, mono },
                }));
              }}
              value={theme.typography.mono}
            >
              {fontChoices.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Border radius (px or rem)
            <input
              className={fieldClass}
              maxLength={16}
              onChange={(event) =>
                setTheme((current) => ({
                  ...current,
                  layout_tokens: {
                    ...current.layout_tokens,
                    radius: event.currentTarget.value,
                  },
                }))
              }
              value={theme.layout_tokens.radius}
            />
          </label>
          <label className="text-sm font-medium">
            Spacing unit (px or rem)
            <input
              className={fieldClass}
              maxLength={16}
              onChange={(event) =>
                setTheme((current) => ({
                  ...current,
                  layout_tokens: {
                    ...current.layout_tokens,
                    spacing: event.currentTarget.value,
                  },
                }))
              }
              value={theme.layout_tokens.spacing}
            />
          </label>
        </div>

        <ColorTokenFields
          mode="light"
          onChange={(light_tokens) =>
            setTheme((current) => ({ ...current, light_tokens }))
          }
          tokens={theme.light_tokens}
        />
        <ColorTokenFields
          mode="dark"
          onChange={(dark_tokens) =>
            setTheme((current) => ({ ...current, dark_tokens }))
          }
          tokens={theme.dark_tokens}
        />

        <aside
          aria-label="WCAG contrast warnings"
          className={
            warnings.length
              ? "rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
              : "rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4"
          }
        >
          <h3 className="text-sm font-semibold">Text contrast</h3>
          {warnings.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">
              Configured text and surface pairs meet WCAG AA contrast.
            </p>
          )}
        </aside>

        <button
          className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          disabled={pending || !draftTheme}
          type="submit"
        >
          Save draft theme
        </button>
      </form>

      <form className="space-y-6 rounded-2xl border border-border bg-card p-4 sm:p-6" onSubmit={saveSettings}>
        <header>
          <p className="text-sm font-medium text-primary">Site settings</p>
          <h2 className="mt-1 text-xl font-semibold">Identity and SEO</h2>
        </header>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Site title
            <input
              className={fieldClass}
              maxLength={120}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  site_title: event.currentTarget.value,
                }))
              }
              required
              value={settings.site_title}
            />
          </label>
          <label className="text-sm font-medium">
            Description
            <textarea
              className={fieldClass}
              maxLength={320}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  site_description: event.currentTarget.value,
                }))
              }
              rows={3}
              value={settings.site_description}
            />
          </label>
          {(
            [
              ["favicon_media_id", "Favicon image"],
              ["og_image_media_id", "Social / Open Graph image"],
            ] as const
          ).map(([key, label]) => {
            const selectedId = settings[key];
            return (
              <label className="text-sm font-medium" key={key}>
                {label}
                <select
                  className={fieldClass}
                  onChange={(event) => updateMedia(key, event.currentTarget.value)}
                  value={selectedId ?? ""}
                >
                  <option value="">No image selected</option>
                  {selectedId && !mediaChoices.some(({ id }) => id === selectedId) && (
                    <option value={selectedId}>Current saved image</option>
                  )}
                  {mediaChoices.map((media) => (
                    <option key={media.id} value={media.id}>
                      {media.fileName}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          <label className="text-sm font-medium sm:col-span-2">
            Footer text
            <textarea
              className={fieldClass}
              maxLength={500}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  footer_text: event.currentTarget.value,
                }))
              }
              rows={2}
              value={settings.footer_text}
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            SEO keywords (comma separated)
            <input
              className={fieldClass}
              maxLength={1200}
              onChange={(event) => setKeywords(event.currentTarget.value)}
              value={keywords}
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Canonical URL (HTTPS)
            <input
              className={fieldClass}
              maxLength={2048}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  seo_metadata: {
                    ...current.seo_metadata,
                    canonical_url: event.currentTarget.value || null,
                  },
                }))
              }
              placeholder="https://example.com"
              type="url"
              value={settings.seo_metadata.canonical_url ?? ""}
            />
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-2">
            <input
              checked={settings.seo_metadata.no_index}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  seo_metadata: {
                    ...current.seo_metadata,
                    no_index: event.currentTarget.checked,
                  },
                }))
              }
              type="checkbox"
            />
            Ask search engines not to index the public site
          </label>
        </div>
        <button
          className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          disabled={pending || !draftSettings}
          type="submit"
        >
          Save draft site settings
        </button>
      </form>
    </div>
  );
}
