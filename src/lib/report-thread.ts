import type { Tables } from "@/integrations/supabase/types";
export function groupReportChanges(changes: Tables<"report_change_logs">[]) {
  const groups = new Map<number, Tables<"report_change_logs">[]>();
  for (const change of changes) groups.set(change.version, [...(groups.get(change.version) ?? []), change]);
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([version, fields]) => ({ version, fields }));
}
