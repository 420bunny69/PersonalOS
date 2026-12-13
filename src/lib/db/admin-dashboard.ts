import "server-only";

import { createClient } from "@/lib/supabase/server";

type StatusTable =
  | "projects"
  | "skills"
  | "skill_categories"
  | "social_links"
  | "education"
  | "experience"
  | "achievements"
  | "currently_exploring"
  | "resume_assets";
type DashboardEntry = {
  key: string;
  title: string;
  published: number;
  draft: number;
};

const contentEntities: Array<[StatusTable | "profiles", string]> = [
  ["profiles", "Profile"],
  ["projects", "Projects"],
  ["skill_categories", "Skill categories"],
  ["skills", "Skills"],
  ["social_links", "Social links"],
  ["education", "Education"],
  ["experience", "Experience"],
  ["achievements", "Achievements"],
  ["currently_exploring", "Currently exploring"],
  ["resume_assets", "Resumes"],
];

async function countStatus(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: StatusTable,
  status: "draft" | "published"
): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("status", status);
  if (error) {
    console.error("[admin/dashboard] Could not count content", {
      code: error.code,
      table,
      status,
    });
    throw new Error("Dashboard content counts could not be loaded. Refresh and try again.");
  }
  return count ?? 0;
}

async function countProfileStage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  stage: "draft" | "published"
): Promise<number> {
  const { count, error } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("stage", stage);
  if (error) {
    console.error("[admin/dashboard] Could not count profile stages", {
      code: error.code,
      stage,
    });
    throw new Error("Dashboard profile counts could not be loaded. Refresh and try again.");
  }
  return count ?? 0;
}

export async function getAdminDashboardOverview(): Promise<{
  counts: DashboardEntry[];
  recentAudit: Array<{
    id: string;
    action: string;
    entity_type: string;
    summary: string;
    created_at: string;
  }>;
}> {
  const supabase = await createClient();
  const counts = await Promise.all(
    contentEntities.map(async ([key, title]) => {
      const [published, draft] =
        key === "profiles"
          ? await Promise.all([
              countProfileStage(supabase, "published"),
              countProfileStage(supabase, "draft"),
            ])
          : await Promise.all([
              countStatus(supabase, key, "published"),
              countStatus(supabase, key, "draft"),
            ]);
      return { key, title, published, draft };
    })
  );
  const { data: recentAudit, error } = await supabase
    .from("admin_audit_logs")
    .select("id, action, entity_type, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) {
    console.error("[admin/dashboard] Could not load recent audit records", {
      code: error.code,
    });
    throw new Error("Recent audit records could not be loaded. Refresh and try again.");
  }

  return { counts, recentAudit: recentAudit ?? [] };
}
