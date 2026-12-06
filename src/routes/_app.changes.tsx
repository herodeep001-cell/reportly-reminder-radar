import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePeople } from "@/hooks/use-me";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip } from "@/components/app/common";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime, label } from "@/lib/format";

export const Route = createFileRoute("/_app/changes")({
  validateSearch: z.object({ q: z.string().optional(), from: z.string().optional(), to: z.string().optional() }),
  head: () => ({ meta: [{ title: "Report Change History — Reportly" }, { name: "description", content: "Permanent before-and-after history for every daily report edit." }, { property: "og:title", content: "Report Change History — Reportly" }, { property: "og:description", content: "Permanent daily report edit history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ChangesPage,
});

function ChangesPage() {
  const people = usePeople();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = useQuery({ queryKey: ["all-report-changes"], queryFn: async () => { const { data, error } = await supabase.from("report_change_logs").select("*").order("created_at", { ascending: false }).limit(2000); if (error) throw error; return data ?? []; } });
  const rows = (q.data ?? []).filter((c) => (!search.q || `${c.editor_name} ${c.field} ${c.reason} ${people.data?.map.get(c.user_id)?.legal_name}`.toLowerCase().includes(search.q.toLowerCase())) && (!search.from || c.created_at.slice(0, 10) >= search.from) && (!search.to || c.created_at.slice(0, 10) <= search.to));
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return <div><PageHeader title="Report Change History" description="Every edited field, its previous and new value, the editor, reason, version and exact timestamp." actions={<ExportMenu name="reportly-report-changes" disabled={!rows.length} rows={() => rows.map((c) => ({ Timestamp: c.created_at, Member: people.data?.map.get(c.user_id)?.legal_name, Editor: c.editor_name, Field: c.field, Previous: c.old_value, New: c.new_value, Reason: c.reason, Version: c.version, Report: c.report_id }))} />} />
    <div className="mb-4 grid gap-2 sm:grid-cols-[2fr_1fr_1fr]"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search member, editor, field or reason" value={search.q ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, q: e.target.value || undefined }) })} /></div><Input type="date" aria-label="From date" value={search.from ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, from: e.target.value || undefined }) })} /><Input type="date" aria-label="To date" value={search.to ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, to: e.target.value || undefined }) })} /></div>
    <div className="rounded-lg border bg-card">{rows.length ? <Table><TableHeader><TableRow><TableHead>Edited</TableHead><TableHead>Member / editor</TableHead><TableHead>Field</TableHead><TableHead>Before</TableHead><TableHead>After</TableHead><TableHead>Reason</TableHead><TableHead /></TableRow></TableHeader><TableBody>{rows.map((c) => <TableRow key={c.id}><TableCell className="text-xs">{fmtDateTime(c.created_at)}<p className="text-muted-foreground">Version {c.version}</p></TableCell><TableCell><PersonChip name={people.data?.map.get(c.user_id)?.nickname} sub={`Edited by ${c.editor_name}`} src={people.data?.map.get(c.user_id)?.avatar_url} /></TableCell><TableCell className="font-medium">{label(c.field)}</TableCell><TableCell className="max-w-40 truncate">{c.old_value || "—"}</TableCell><TableCell className="max-w-40 truncate">{c.new_value || "—"}</TableCell><TableCell className="max-w-44 truncate text-xs text-muted-foreground">{c.reason || "—"}</TableCell><TableCell><Link to="/reports/$id" params={{ id: c.report_id }} className="text-success hover:underline">Open report</Link></TableCell></TableRow>)}</TableBody></Table> : <EmptyState title="No report changes match" description="Edits will appear here automatically; records cannot be deleted." />}</div>
  </div>;
}
