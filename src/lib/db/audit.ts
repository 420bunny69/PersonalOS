import { createClient } from "@/lib/supabase/server";
import type { Json, TablesInsert } from "@/lib/supabase/types";

export async function recordAdminAuditLog(entry: {
  adminUserId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  diff?: Json | null;
}) {
  const supabase = await createClient();
  const payload: TablesInsert<"admin_audit_logs"> = {
    admin_user_id: entry.adminUserId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    summary: entry.summary,
    diff: entry.diff ?? null,
  };

  const { error } = await supabase.from("admin_audit_logs").insert(payload);
  if (error) {
    throw new Error(`Failed to write audit log: ${error.message}`);
  }
}
