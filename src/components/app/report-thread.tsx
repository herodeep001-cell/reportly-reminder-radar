import type { Tables } from "@/integrations/supabase/types";
import { groupReportChanges } from "@/lib/report-thread";
import { fmtDateTime, label } from "@/lib/format";
export function ReportThread({ submittedAt, changes }: { submittedAt: string; changes: Tables<"report_change_logs">[] }) {
  return <ol aria-label="Report history thread" className="ml-1 min-w-0 space-y-4 border-l border-border py-2 pl-4 text-sm sm:ml-2 sm:pl-5">
    <li><p className="font-medium">Original report · v1</p><p className="text-xs text-muted-foreground">{fmtDateTime(submittedAt)}</p></li>
    {groupReportChanges(changes).map(({ version, fields }) => { const first = fields[0]; if (!first) return null; return <li key={version} className="min-w-0 space-y-2"><div className="min-w-0"><p className="break-words font-medium">{first.editor_name ?? "Unknown editor"} · v{version}</p><p className="text-xs text-muted-foreground">{fmtDateTime(first.created_at)}</p><p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{first.reason || "No reason recorded"}</p></div><dl className="space-y-2">{fields.map((field) => <div key={field.id}><dt className="break-words font-medium">{label(field.field)}</dt><dd className="grid min-w-0 gap-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] sm:grid-cols-2"><span className="text-muted-foreground">Before: {field.old_value ?? "—"}</span><span>After: {field.new_value ?? "—"}</span></dd></div>)}</dl></li>; })}
  </ol>;
}
