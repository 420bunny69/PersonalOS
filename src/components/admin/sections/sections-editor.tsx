"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  publishDraftSections,
  reorderDraftSections,
  saveDraftSection,
} from "@/app/admin/sections/actions";
import type { SectionActionResult } from "@/app/admin/sections/actions";
import type { SectionConfigForm } from "@/lib/sections/registry";
import type { Json, Tables } from "@/lib/supabase/types";

type Section = Tables<"site_sections">;
type EditorSection = { section: Section; configForm: SectionConfigForm | null };

const fieldClass =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

function configObject(value: Json): Record<string, Json> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const config: Record<string, Json> = {};
  for (const [key, fieldValue] of Object.entries(value)) {
    if (fieldValue !== undefined) config[key] = fieldValue;
  }
  return config;
}

function SortableSection({
  item,
  index,
  disabled,
}: {
  item: EditorSection;
  index: number;
  disabled: boolean;
}) {
  const router = useRouter();
  const [section, setSection] = useState(item.section);
  const [title, setTitle] = useState(item.section.title);
  const [description, setDescription] = useState(
    item.section.description ?? ""
  );
  const [config, setConfig] = useState<Record<string, Json>>(
    configObject(item.configForm?.config ?? item.section.config)
  );
  const [configInvalid, setConfigInvalid] = useState(
    item.configForm?.valid === false
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  function showResult(result: SectionActionResult, success: string) {
    if (!result.success) {
      setMessage(result.error);
      return;
    }
    setMessage(result.warning || success);
    router.refresh();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveDraftSection({
          id: section.id,
          title,
          description,
          is_enabled: section.is_enabled,
          config,
        });
        if (result.success) {
          setConfigInvalid(false);
          setSection((current) => ({
            ...current,
            title: title.trim(),
            description: description || null,
            config,
          }));
          setTitle(title.trim());
        }
        showResult(result, "Draft section saved.");
      } catch {
        setMessage("The draft section could not be saved. Refresh and try again.");
      }
    });
  }

  function toggleEnabled(enabled: boolean) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveDraftSection({
          id: section.id,
          title,
          description,
          is_enabled: enabled,
          config,
        });
        if (result.success) {
          setConfigInvalid(false);
          setSection((current) => ({
            ...current,
            title: title.trim(),
            description: description || null,
            is_enabled: enabled,
            config,
          }));
          setTitle(title.trim());
        }
        showResult(
          result,
          enabled ? "Section enabled in draft." : "Section disabled in draft."
        );
      } catch {
        setMessage("Section visibility could not be saved. Refresh and try again.");
      }
    });
  }

  return (
    <li
      className="list-none rounded-2xl border border-border bg-card"
      ref={setNodeRef}
      style={style}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            aria-label={`Reorder ${section.title}`}
            className="touch-none rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            type="button"
            {...attributes}
            {...listeners}
          >
            <GripVertical aria-hidden="true" size={18} />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-semibold">{section.title}</h2>
            <p className="text-xs text-muted-foreground">
              {section.section_key} · position {index + 1}
            </p>
          </div>
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
          <input
            checked={section.is_enabled}
            disabled={pending}
            onChange={(event) => toggleEnabled(event.currentTarget.checked)}
            type="checkbox"
          />
          {section.is_enabled ? "Enabled" : "Disabled"}
        </label>
      </div>

      <form className="space-y-5 p-4 sm:p-5" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Title
            <input
              className={fieldClass}
              maxLength={160}
              onChange={(event) => setTitle(event.currentTarget.value)}
              required
              value={title}
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Description
            <textarea
              className={fieldClass}
              maxLength={2000}
              onChange={(event) => setDescription(event.currentTarget.value)}
              rows={3}
              value={description}
            />
          </label>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Section settings</legend>
          {configInvalid && (
            <p className="text-sm text-amber-700 dark:text-amber-300">
              The stored config did not match this section&apos;s schema. Schema
              defaults are loaded; save to replace the invalid values.
            </p>
          )}
          {!item.configForm ? (
            <p className="text-sm text-muted-foreground">
              This section has no registered config schema.
            </p>
          ) : item.configForm.fields.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This section has no configurable settings.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {item.configForm.fields.map((field) => {
                const value = config[field.name];
                if (field.kind === "boolean") {
                  return (
                    <label
                      className="flex min-h-10 items-center gap-2 text-sm"
                      key={field.name}
                    >
                      <input
                        checked={typeof value === "boolean" ? value : false}
                        onChange={(event) =>
                          setConfig((current) => ({
                            ...current,
                            [field.name]: event.currentTarget.checked,
                          }))
                        }
                        type="checkbox"
                      />
                      {field.label}
                    </label>
                  );
                }
                if (field.kind === "number") {
                  return (
                    <label
                      className="text-sm font-medium"
                      key={field.name}
                    >
                      {field.label}
                      <input
                        className={fieldClass}
                        max={field.maximum}
                        min={field.minimum}
                        onChange={(event) =>
                          setConfig((current) => ({
                            ...current,
                            [field.name]: Number(event.currentTarget.value),
                          }))
                        }
                        step="1"
                        type="number"
                        value={typeof value === "number" ? value : ""}
                      />
                    </label>
                  );
                }
                return (
                  <label
                    className="text-sm font-medium"
                    key={field.name}
                  >
                    {field.label}
                    <select
                      className={fieldClass}
                      onChange={(event) => {
                        const selected = event.currentTarget.value;
                        const selectedValue =
                          typeof field.defaultValue === "number"
                            ? Number(selected)
                            : selected;
                        setConfig((current) => ({
                          ...current,
                          [field.name]: selectedValue,
                        }));
                      }}
                      value={String(value ?? field.defaultValue)}
                    >
                      {field.choices?.map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        {message && (
          <p
            aria-live="polite"
            className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm"
            role="status"
          >
            {message}
          </p>
        )}
        <button
          className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          disabled={pending}
          type="submit"
        >
          Save section
        </button>
      </form>
    </li>
  );
}

export function SectionsEditor({
  sections: initialSections,
}: {
  sections: EditorSection[];
}) {
  const router = useRouter();
  const [sections, setSections] = useState(initialSections);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function nameFor(id: string): string {
    return (
      sections.find((item) => item.section.id === id)?.section.title ??
      "Unknown section"
    );
  }

  const announcements: Announcements = {
    onDragStart({ active }) {
      const position = sections.findIndex(
        (item) => item.section.id === active.id
      );
      return `Picked up ${nameFor(String(active.id))}, position ${position + 1} of ${sections.length}.`;
    },
    onDragOver({ active, over }) {
      if (!over) return;
      const position = sections.findIndex(
        (item) => item.section.id === over.id
      );
      return `${nameFor(String(active.id))} is over position ${position + 1} of ${sections.length}.`;
    },
    onDragEnd({ active, over }) {
      if (!over) return `${nameFor(String(active.id))} was not moved.`;
      const position = sections.findIndex(
        (item) => item.section.id === over.id
      );
      return `Moved ${nameFor(String(active.id))} to position ${position + 1} of ${sections.length}.`;
    },
    onDragCancel({ active }) {
      return `Reordering ${nameFor(String(active.id))} was cancelled.`;
    },
  };

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sections.findIndex(
      (item) => item.section.id === active.id
    );
    const newIndex = sections.findIndex(
      (item) => item.section.id === over.id
    );
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(sections, oldIndex, newIndex);
    setSections(reordered);
    setMessage("");
    startTransition(async () => {
      try {
        const result = await reorderDraftSections({
          ids: reordered.map(({ section }) => section.id),
        });
        if (!result.success) {
          setSections(sections);
          setMessage(result.error);
          router.refresh();
          return;
        }
        setMessage(result.warning || "Section order saved.");
      } catch {
        setSections(sections);
        setMessage("The section order could not be saved. Refresh and try again.");
        router.refresh();
      }
    });
  }

  function publish() {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await publishDraftSections({});
        if (!result.success) {
          setMessage(result.error);
          return;
        }
        setMessage(result.warning || "Draft sections published.");
        router.refresh();
      } catch {
        setMessage("Draft sections could not be published. Refresh and try again.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Changes stay in draft and are visible only in Preview until you
          publish. Drag sections or use the keyboard reorder handle.
        </p>
        <button
          className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          disabled={pending}
          onClick={publish}
          type="button"
        >
          Publish sections
        </button>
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

      {sections.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          No draft sections are available to edit.
        </p>
      ) : (
        <DndContext
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable:
                "To reorder a section, press Space or Enter to pick it up, use the arrow keys to move it, then press Space or Enter to drop it. Press Escape to cancel.",
            },
          }}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          sensors={sensors}
        >
          <SortableContext
            items={sections.map(({ section }) => section.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-4">
              {sections.map((item, index) => (
                <SortableSection
                  disabled={pending}
                  index={index}
                  item={item}
                  key={item.section.id}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
