import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { SectionComponentProps, SiteSection } from "@/lib/sections/registry";
import type { PortfolioProject } from "@/lib/db/portfolio";
import { ContactForm } from "@/components/public/contact-form";
import { ResumeDownloadLink } from "@/components/public/resume-download-link";
import { safeExternalUrl } from "@/lib/security/external-url";

function SectionFrame({
  section,
  children,
  className = "",
}: {
  section: SiteSection;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${section.section_key}-heading`}
      className={`scroll-mt-24 py-16 sm:py-20 lg:py-24 ${className}`}
      id={section.section_key}
    >
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="mb-9 max-w-2xl sm:mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {section.section_key.replaceAll("_", " ")}
          </p>
          <h2
            className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            id={`${section.section_key}-heading`}
          >
            {section.title}
          </h2>
          {section.description && (
            <p className="mt-3 text-base leading-7 text-muted-foreground sm:text-lg">
              {section.description}
            </p>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}

function EmptyNote({ children }: { children: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-6 text-sm leading-6 text-muted-foreground">
      {children}
    </p>
  );
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-foreground/5">
      <Link
        aria-label={`View ${project.title}`}
        className="block"
        href={`/projects/${encodeURIComponent(project.slug)}`}
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-primary/15 via-muted to-accent">
          {project.cover && (
            <Image
              alt={project.cover.alt_text || project.title}
              className="object-cover transition duration-500 group-hover:scale-105"
              fill
              priority={false}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              src={project.cover.publicUrl}
              unoptimized
            />
          )}
          <span className="absolute left-4 top-4 rounded-full border border-white/40 bg-background/85 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur">
            {project.category}
          </span>
        </div>
        <div className="p-5 sm:p-6">
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            {project.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
            {project.summary}
          </p>
          {project.technologies.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
              {project.technologies.slice(0, 5).map((technology) => (
                <li
                  className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                  key={technology}
                >
                  {technology}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Link>
    </article>
  );
}

export function HeroSection({
  section,
  config,
  data,
}: SectionComponentProps<{
  showAvailability: boolean;
  showSocialLinks: boolean;
}>) {
  const profile = data.profile;
  const socialLinks = config.showSocialLinks
    ? data.socialLinks
        .map((link) => ({ ...link, href: safeExternalUrl(link.url) }))
        .filter((link) => link.href)
    : [];
  const availabilityVisible =
    config.showAvailability &&
    profile?.availability_status !== "hidden" &&
    profile?.availability_status !== "unavailable";

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden bg-[#101c1b] py-16 text-white sm:py-24 lg:py-28"
      id={section.section_key}
    >
      <div className="pointer-events-none absolute -right-32 -top-32 -z-10 h-96 w-96 rounded-full bg-emerald-300/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 left-1/4 -z-10 h-96 w-96 rounded-full bg-cyan-300/10 blur-3xl" />
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 sm:px-8 md:grid-cols-[1.3fr_0.7fr] lg:gap-16 lg:px-12">
        <div>
          {availabilityVisible && (
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-emerald-100">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              {profile?.availability_text ||
                (profile?.availability_status === "limited"
                  ? "Open to select opportunities"
                  : "Open to opportunities")}
            </p>
          )}
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-200">
            {section.description || "A little about what I do"}
          </p>
          <h1
            className="mt-5 max-w-4xl text-5xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-6xl lg:text-7xl"
            id="hero-heading"
          >
            {profile?.full_name || section.title}
          </h1>
          <p className="mt-5 max-w-2xl text-xl font-medium leading-8 text-white/85 sm:text-2xl">
            {profile?.headline || "A personal portfolio, shaped by curiosity."}
          </p>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
            {profile?.short_bio ||
              "Published profile details will appear here when available."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {data.projects.length > 0 && (
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald-200 px-6 text-sm font-semibold text-[#10201d] transition hover:bg-white"
                href="#projects"
              >
                Explore projects
              </Link>
            )}
            {profile?.email && (
              <a
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
                href={`mailto:${encodeURIComponent(profile.email)}`}
              >
                Get in touch
              </a>
            )}
            {data.resumeAvailable && <ResumeDownloadLink />}
          </div>
          {socialLinks.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2">
              {socialLinks.map((link) => (
                <li key={link.id}>
                  <a
                    className="text-sm text-white/65 underline-offset-4 hover:text-white hover:underline"
                    href={link.href!}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute -inset-4 rotate-3 rounded-[2rem] border border-emerald-100/20" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-[1.7rem] border border-white/10 bg-gradient-to-br from-emerald-100/15 via-white/5 to-cyan-100/10">
            {profile?.avatar && (
              <Image
                alt={profile.avatar.alt_text || profile.full_name}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 80vw, 30vw"
                src={profile.avatar.publicUrl}
                unoptimized
              />
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101c1b]/90 to-transparent p-6 pt-20">
              <p className="text-sm text-white/65">
                {profile?.location || "Based wherever ideas take me"}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {profile?.full_name || "PersonalOS"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AboutSection({
  section,
  config,
  data,
}: SectionComponentProps<{
  showInterests: boolean;
  showLearningGoals: boolean;
}>) {
  const profile = data.profile;
  const paragraphs = (profile?.about_markdown || "")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const lists = [
    ...(config.showInterests && profile?.interests.length
      ? [{ label: "Interests", items: profile.interests }]
      : []),
    ...(config.showLearningGoals && profile?.learning_goals.length
      ? [{ label: "Learning goals", items: profile.learning_goals }]
      : []),
  ];

  return (
    <SectionFrame section={section} className="bg-background">
      {!profile && paragraphs.length === 0 && lists.length === 0 ? (
        <EmptyNote>No published about information yet.</EmptyNote>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
          <div className="space-y-5 text-base leading-8 text-muted-foreground">
            {paragraphs.length > 0 ? (
              paragraphs.map((paragraph, index) => (
                <p className="whitespace-pre-line" key={`${index}-${paragraph}`}>
                  {paragraph}
                </p>
              ))
            ) : (
              <p>{profile?.short_bio || "More about me will be added soon."}</p>
            )}
          </div>
          {lists.length > 0 && (
            <div className="grid content-start gap-6">
              {lists.map(({ label, items }) => (
                <div
                  className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                  key={label}
                >
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">
                    {label}
                  </h3>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {items.map((item) => (
                      <li
                        className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground"
                        key={item}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </SectionFrame>
  );
}

export function ProjectsSection({
  section,
  config,
  data,
}: SectionComponentProps<{
  maxItems: number;
  columns: 2 | 3;
  featuredOnly: boolean;
}>) {
  const projects = data.projects
    .filter((project) => !config.featuredOnly || project.is_featured)
    .slice(0, config.maxItems);

  return (
    <SectionFrame section={section} className="bg-muted/40">
      {projects.length === 0 ? (
        <EmptyNote>No published projects yet.</EmptyNote>
      ) : (
        <div
          className={`grid gap-5 sm:grid-cols-2 lg:gap-7 ${
            config.columns === 3 ? "xl:grid-cols-3" : "xl:grid-cols-2"
          }`}
        >
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

export function SkillsSection({
  section,
  config,
  data,
}: SectionComponentProps<{ showDescriptions: boolean }>) {
  return (
    <SectionFrame section={section} className="bg-background">
      {data.skillCategories.length === 0 ? (
        <EmptyNote>No published skills yet.</EmptyNote>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.skillCategories.map((category) => {
            const skills = data.skills.filter(
              (skill) => skill.category_id === category.id
            );
            return (
              <article
                className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                key={category.id}
              >
                <h3 className="text-lg font-semibold text-foreground">
                  {category.name}
                </h3>
                {category.description && (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {category.description}
                  </p>
                )}
                {skills.length > 0 ? (
                  <ul className="mt-5 grid gap-3">
                    {skills.map((skill) => (
                      <li className="flex items-start gap-3" key={skill.id}>
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                        <span>
                          <span className="text-sm font-medium text-foreground">
                            {skill.name}
                          </span>
                          {config.showDescriptions && skill.description && (
                            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                              {skill.description}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No published skills in this category yet.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SectionFrame>
  );
}

function formatDate(value: string | null): string {
  if (!value) return "Present";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function EducationSection({
  section,
  config,
  data,
}: SectionComponentProps<{ maxItems: number }>) {
  const education = data.education.slice(0, config.maxItems);
  return (
    <SectionFrame section={section} className="bg-muted/40">
      {education.length === 0 ? (
        <EmptyNote>No published education records yet.</EmptyNote>
      ) : (
        <div className="grid gap-4">
          {education.map((item) => (
            <article
              className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[1fr_auto] sm:p-6"
              key={item.id}
            >
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {item.degree}
                  {item.field_of_study ? ` · ${item.field_of_study}` : ""}
                </h3>
                <p className="mt-1 text-sm font-medium text-primary">
                  {item.institution}
                  {item.location ? ` · ${item.location}` : ""}
                </p>
                {item.description && (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {item.description}
                  </p>
                )}
                {item.coursework.length > 0 && (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    Coursework: {item.coursework.join(" · ")}
                  </p>
                )}
              </div>
              <div className="text-left text-sm text-muted-foreground sm:text-right">
                <p>
                  {formatDate(item.start_date)} –{" "}
                  {item.is_current ? "Present" : formatDate(item.end_date)}
                </p>
                {item.grade_label && (
                  <p className="mt-1 font-medium text-foreground">
                    {item.grade_label}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

export function ExperienceSection({
  section,
  config,
  data,
}: SectionComponentProps<{ maxItems: number }>) {
  const records = data.experience.slice(0, config.maxItems);
  return (
    <SectionFrame section={section} className="bg-background">
      {records.length === 0 ? (
        <EmptyNote>No published experience or activity yet.</EmptyNote>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {records.map((item) => (
            <article
              className="rounded-2xl border border-border bg-card p-5 sm:p-6"
              key={item.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    {item.experience_type.replaceAll("_", " ")}
                  </p>
                  <h3 className="mt-2 text-lg font-semibold text-foreground">
                    {item.role_title}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.organization}
                    {item.location ? ` · ${item.location}` : ""}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatDate(item.start_date)} –{" "}
                  {item.is_current ? "Present" : formatDate(item.end_date)}
                </p>
              </div>
              {item.description && (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">
                  {item.description}
                </p>
              )}
              {item.highlights.length > 0 && (
                <ul className="mt-4 grid gap-2 text-sm leading-6 text-muted-foreground">
                  {item.highlights.map((highlight) => (
                    <li className="flex gap-2" key={highlight}>
                      <span className="text-primary">↳</span>
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              )}
              {item.technologies.length > 0 && (
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  {item.technologies.join(" · ")}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </SectionFrame>
  );
}

export function AchievementsSection({
  section,
  config,
  data,
}: SectionComponentProps<{ maxItems: number }>) {
  const achievements = data.achievements.slice(0, config.maxItems);
  return (
    <SectionFrame section={section} className="bg-muted/40">
      {achievements.length === 0 ? (
        <EmptyNote>No published achievements yet.</EmptyNote>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {achievements.map((item) => {
            const href = safeExternalUrl(item.credential_url);
            return (
              <article
                className="overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6"
                key={item.id}
              >
                {item.certificate && (
                  <Image
                    alt={item.certificate.alt_text || item.title}
                    className="mb-5 aspect-video w-full rounded-xl object-cover"
                    height={720}
                    src={item.certificate.publicUrl}
                    unoptimized
                    width={1280}
                  />
                )}
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {item.category}
                </p>
                <h3 className="mt-3 text-lg font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.issuer}
                  {item.issued_date
                    ? ` · ${formatDate(item.issued_date)}`
                    : ""}
                </p>
                {item.description && (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {item.description}
                  </p>
                )}
                {href && (
                  <a
                    className="mt-4 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
                    href={href}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Verify credential
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SectionFrame>
  );
}

export function ExploringSection({
  section,
  config,
  data,
}: SectionComponentProps<{ maxItems: number }>) {
  const items = data.currentlyExploring.slice(0, config.maxItems);
  return (
    <SectionFrame section={section} className="bg-background">
      {items.length === 0 ? (
        <EmptyNote>No current learning topics have been published yet.</EmptyNote>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const href = safeExternalUrl(item.resource_url);
            return (
              <article
                className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                key={item.id}
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {item.topic}
                </p>
                <h3 className="mt-3 text-lg font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {item.description}
                </p>
                {item.progress_label && (
                  <p className="mt-4 inline-flex rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                    {item.progress_label}
                  </p>
                )}
                {href && (
                  <a
                    className="mt-4 block text-sm font-medium text-primary underline-offset-4 hover:underline"
                    href={href}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Explore resource
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SectionFrame>
  );
}

export function ContactSection({
  section,
  config,
  data,
}: SectionComponentProps<{ showForm: boolean }>) {
  const enabled = data.settings?.contact_enabled ?? true;
  const email = data.profile?.email;
  return (
    <SectionFrame section={section} className="bg-muted/40">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div>
          <p className="text-base leading-7 text-muted-foreground">
            {enabled
              ? "Have a project in mind or want to say hello? Send a note."
              : "Contact is currently unavailable."}
          </p>
          {email && enabled && (
            <a
              className="mt-5 inline-flex break-all text-base font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4"
              href={`mailto:${encodeURIComponent(email)}`}
            >
              {email}
            </a>
          )}
          {data.socialLinks.length > 0 && (
            <ul className="mt-6 grid gap-3">
              {data.socialLinks.map((link) => {
                const href = safeExternalUrl(link.url);
                return href ? (
                  <li key={link.id}>
                    <a
                      className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      href={href}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {link.label}
                    </a>
                  </li>
                ) : null;
              })}
            </ul>
          )}
        </div>
        {enabled && config.showForm ? (
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <ContactForm />
          </div>
        ) : (
          <EmptyNote>
            {enabled
              ? "The contact form is not available."
              : "The owner is not accepting contact messages right now."}
          </EmptyNote>
        )}
      </div>
    </SectionFrame>
  );
}
