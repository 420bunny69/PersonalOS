import { Fragment } from "react";
import { sectionRegistry } from "@/lib/sections/registry";
import type { PortfolioData } from "@/lib/db/portfolio";

export function SectionRenderer({ data }: { data: PortfolioData }) {
  const sections = data.sections.filter(
    (section) => section.stage === "published" && section.is_enabled
  ).sort((left, right) => left.display_order - right.display_order);

  if (sections.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          Personal portfolio
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Nothing published yet
        </h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          Published portfolio sections will appear here when they are ready.
        </p>
      </div>
    );
  }

  return (
    <>
      {sections.map((section) => {
        const definition = Object.hasOwn(sectionRegistry, section.section_key)
          ? sectionRegistry[
              section.section_key as keyof typeof sectionRegistry
            ]
          : undefined;
        if (!definition) {
          console.warn(
            `[SectionRegistry] Unknown section_key "${section.section_key}" (id=${section.id}) — skipped.`
          );
          return null;
        }

        return (
          <Fragment key={section.id}>
            {definition.render(section, data)}
          </Fragment>
        );
      })}
    </>
  );
}
