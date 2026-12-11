import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, Search } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePeople } from "@/hooks/use-me";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip } from "@/components/app/common";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime, label } from "@/lib/format";

export const Route = createFileRoute("/_app/activity")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({ meta: [{ title: "Activity Log — Reportly" }, { name: "description", content: "Permanent audit history of administrative, reporting, order and financial actions." }, { property: "og:title", content: "Activity Log — Reportly" }, { property: "og:description", content: "Permanent Reportly audit history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ActivityPage,
});

function ActivityPage() {
  const people = usePeople();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = useQuery({ queryKey: ["activity-log"], queryFn: async () => { const { data, error } = await supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(1000); if (error) throw error; return data ?? []; } });
  const rows = (q.data ?? []).filter((a) => !search.q || `${a.action} ${a.table_name} ${a.record_id} ${people.data?.map.get(a.actor_id ?? "")?.legal_name} ${people.data?.map.get(a.affected_user_id ?? "")?.legal_name}`.toLowerCase().includes(search.q.toLowerCase()));
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return <div><PageHeader title="Activity Log" description="A permanent audit trail showing who acted, who was affected, the record and exact timestamp." actions={<ExportMenu name="reportly-activity" disabled={!rows.length} rows={() => rows.map((a) => ({ Timestamp: a.created_at, Actor: people.data?.map.get(a.actor_id ?? "")?.legal_name, Action: a.action, AffectedUser: people.data?.map.get(a.affected_user_id ?? "")?.legal_name, Table: a.table_name, Record: a.record_id, Previous: JSON.stringify(a.old_data), New: JSON.stringify(a.new_data) }))} />} />
    <div className="relative mb-4 max-w-xl"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search person, action, table or record ID" value={search.q ?? ""} onChange={(e) => navigate({ search: { q: e.target.value || undefined } })} /></div>
    <div className="rounded-lg border bg-card">{rows.length ? <><div className="space-y-3 p-3 md:hidden">{rows.map((a) => <article key={a.id} className="rounded-xl border bg-background p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</p><p className="mt-1 flex items-center gap-2 font-semibold"><Activity className="size-4 shrink-0 text-success" />{label(a.action)}</p><p className="text-xs text-muted-foreground">{a.table_name}</p></div></div><div className="mt-3 grid gap-2 text-sm"><div><p className="text-[11px] text-muted-foreground">Person responsible</p><PersonChip name={people.data?.map.get(a.actor_id ?? "")?.nickname ?? "System"} src={people.data?.map.get(a.actor_id ?? "")?.avatar_url} /></div><div><p className="text-[11px] text-muted-foreground">Affected user</p><p className="break-words">{people.data?.map.get(a.affected_user_id ?? "")?.legal_name ?? "—"}</p></div><div><p className="text-[11px] text-muted-foreground">Record</p><p className="break-all font-mono text-xs">{a.record_id ?? "—"}</p></div></div>{(a.old_data || a.new_data) && <details className="mt-3 border-t pt-2"><summary className="cursor-pointer text-xs font-semibold text-success">View change details</summary><pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-[10px]">{JSON.stringify({ previous: a.old_data, new: a.new_data }, null, 2)}</pre></details>}</article>)}</div><div className="hidden overflow-x-auto md:block"><Table className="min-w-[760px]"><TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Person responsible</TableHead><TableHead>Action</TableHead><TableHead>Affected user</TableHead><TableHead>Record</TableHead></TableRow></TableHeader><TableBody>{rows.map((a) => <TableRow key={a.id}><TableCell className="whitespace-nowrap text-xs">{fmtDateTime(a.created_at)}</TableCell><TableCell><PersonChip name={people.data?.map.get(a.actor_id ?? "")?.nickname ?? "System"} src={people.data?.map.get(a.actor_id ?? "")?.avatar_url} /></TableCell><TableCell><p className="flex items-center gap-2 font-medium"><Activity className="size-4 text-success" />{label(a.action)}</p><p className="text-xs text-muted-foreground">{a.table_name}</p></TableCell><TableCell>{people.data?.map.get(a.affected_user_id ?? "")?.legal_name ?? "—"}</TableCell><TableCell><span className="font-mono text-xs">{a.record_id ?? "—"}</span>{(a.old_data || a.new_data) && <details className="mt-1"><summary className="cursor-pointer text-xs text-success">View values</summary><pre className="mt-2 max-w-sm overflow-auto rounded bg-muted p-2 text-[10px]">{JSON.stringify({ previous: a.old_data, new: a.new_data }, null, 2)}</pre></details>}</TableCell></TableRow>)}</TableBody></Table></div></> : <EmptyState title="No activity records match" />}</div>
  </div>;
}
