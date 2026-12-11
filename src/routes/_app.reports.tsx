import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Fragment, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ReportThread } from "@/components/app/report-thread";
import { Eye, Search } from "lucide-react";
import { z } from "zod";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { useReports, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip, StatusBadge } from "@/components/app/common";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { daysAgoISO, fmtDateTime } from "@/lib/format";

const searchSchema = z.object({ q: z.string().optional(), from: z.string().optional(), to: z.string().optional(), status: z.string().optional() });
export const Route = createFileRoute("/_app/reports")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Report History — Reportly" }, { name: "description", content: "Search, filter and export authorised daily reports." }, { property: "og:title", content: "Report History — Reportly" }, { property: "og:description", content: "Daily report history and permanent change records." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ReportHistoryRoute,
});

function ReportHistory() {
  const me = useRequiredMe();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? (supervised.data === undefined ? undefined : [...new Set([me.id, ...supervised.data])]) : [me.id];
  const reports = useReports({ userIds: ids, since: daysAgoISO(89) });
  const changes = useQuery({ queryKey: ["history-changes", ids], enabled: ids !== undefined, queryFn: async () => { const { data, error } = await supabase.from("report_change_logs").select("*").in("user_id", ids?.length ? ids : ["00000000-0000-0000-0000-000000000000"]).order("version"); if (error) throw error; return data ?? []; } });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const update = (patch: Partial<typeof search>) => navigate({ search: (prev) => ({ ...prev, ...patch }) });
  const filtered = useMemo(() => (reports.data ?? []).filter((r) => {
    const p = people.data?.map.get(r.user_id);
    const hay = `${p?.legal_name ?? ""} ${p?.nickname ?? ""} ${r.report_date} ${r.id}`.toLowerCase();
    return (!search.q || hay.includes(search.q.toLowerCase())) && (!search.from || r.report_date >= search.from) && (!search.to || r.report_date <= search.to) && (!search.status || search.status === "all" || (search.status === "late" ? r.is_late : r.status === search.status));
  }), [reports.data, people.data, search]);

  if (reports.error || people.error || supervised.error) return <ErrorBox error={reports.error ?? people.error ?? supervised.error} />;
  if (reports.isLoading || people.isLoading || supervised.isLoading || ids === undefined) return <Loading />;
  return <div>
    <PageHeader title={me.isSuper ? "All Reports" : me.isAdmin ? "Team Reports" : "Report History"} description="Search submitted reports and open any record to see its permanent change history." actions={<div className="w-full sm:w-auto"><ExportMenu name="reportly-reports" disabled={!filtered.length} rows={() => filtered.map((r) => ({ Date: r.report_date, Member: people.data?.map.get(r.user_id)?.legal_name, Status: r.status, Late: r.is_late, Scouted: r.prospects_scouted, Contacted: r.prospects_contacted, Replies: r.replies_received, Attended: r.attended_office, Submitted: r.submitted_at, Version: r.version }))} /></div>} /> />
    <div className="mb-5 grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:grid-cols-2 sm:p-4 lg:grid-cols-[2fr_1fr_1fr_1fr]">
      <div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search member, date or report ID" value={search.q ?? ""} onChange={(e) => update({ q: e.target.value || undefined })} /></div>
      <Input type="date" aria-label="From date" value={search.from ?? ""} onChange={(e) => update({ from: e.target.value || undefined })} />
      <Input type="date" aria-label="To date" value={search.to ?? ""} onChange={(e) => update({ to: e.target.value || undefined })} />
      <Select value={search.status ?? "all"} onValueChange={(v) => update({ status: v === "all" ? undefined : v })}><SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="submitted">Submitted</SelectItem><SelectItem value="late">Late</SelectItem><SelectItem value="flagged">Flagged</SelectItem></SelectContent></Select>
    </div>
    <div className="w-full min-w-0 space-y-3 overflow-x-clip rounded-2xl md:rounded-none">
    <div className="grid min-w-0 grid-cols-1 gap-3 lg:hidden">
      {filtered.length ? filtered.map((r) => { const p = people.data?.map.get(r.user_id); const reportChanges = (changes.data ?? []).filter((change) => change.report_id === r.id); return <article key={r.id} className="min-w-0 overflow-hidden rounded-xl border border-border/70 bg-card p-3.5 shadow-sm sm:p-4">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0 flex-1"><p className="break-words text-sm font-bold tabular-nums">{r.report_date}{r.version > 1 && <span className="ml-2 text-xs font-normal text-muted-foreground">v{r.version}</span>}</p><div className="mt-2 min-w-0"><PersonChip name={p?.nickname} sub={me.isSuper ? p?.legal_name : undefined} src={p?.avatar_url} /></div></div>
          <StatusBadge status={r.status} className="max-w-[45%] shrink-0" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-lg bg-muted/50 p-2.5"><p className="break-words text-[10px] leading-4 text-muted-foreground sm:text-xs">Scouted</p><p className="mt-1 text-base font-bold tabular-nums">{r.prospects_scouted}</p></div>
          <div className="min-w-0 rounded-lg bg-muted/50 p-2.5"><p className="break-words text-[10px] leading-4 text-muted-foreground sm:text-xs">Contacted</p><p className="mt-1 text-base font-bold tabular-nums">{r.prospects_contacted}</p></div>
          <div className="min-w-0 rounded-lg bg-muted/50 p-2.5"><p className="break-words text-[10px] leading-4 text-muted-foreground sm:text-xs">Replies</p><p className="mt-1 text-base font-bold tabular-nums">{r.replies_received}</p></div>
        </div>
        <div className="mt-3 flex min-w-0 flex-col gap-1.5 text-xs text-muted-foreground"><span>{r.attended_office ? "Office attended" : "Absent"}{r.is_late ? " · Late" : ""}</span><span className="break-words">{fmtDateTime(r.submitted_at)}</span></div>
        <Link to="/reports/$id" params={{ id: r.id }} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary/8 px-3 text-sm font-semibold text-primary hover:bg-primary/12"><Eye className="size-4" /> Open report</Link>
        <details className="mt-3 min-w-0 border-t pt-3"><summary className="cursor-pointer py-1 text-sm font-semibold">Change history <span className="text-xs font-normal text-muted-foreground">({reportChanges.length} changes)</span></summary><div className="mt-3 min-w-0 overflow-hidden">{changes.isLoading ? <Loading /> : changes.error ? <ErrorBox error={changes.error} /> : <ReportThread submittedAt={r.submitted_at} changes={reportChanges} />}</div></details>
      </article>; }) : <EmptyState title="No reports match" description="Try changing the dates, status or search text." />}
    </div>
\n    <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_2px_12px_-8px_rgba(15,23,42,0.16)] lg:block">
      {filtered.length ? <Table className="min-w-[900px] whitespace-nowrap"><TableHeader><TableRow><TableHead>Report date</TableHead><TableHead>Member</TableHead><TableHead>Scouting</TableHead><TableHead>Prospecting</TableHead><TableHead>Attendance</TableHead><TableHead>Status</TableHead><TableHead>Submitted</TableHead><TableHead /></TableRow></TableHeader><TableBody>{filtered.map((r) => { const p = people.data?.map.get(r.user_id); return <Fragment key={r.id}><TableRow><TableCell className="font-medium">{r.report_date}{r.version > 1 && <span className="ml-2 text-xs text-muted-foreground">v{r.version}</span>}</TableCell><TableCell><PersonChip name={p?.nickname} sub={me.isSuper ? p?.legal_name : undefined} src={p?.avatar_url} /></TableCell><TableCell>{r.prospects_scouted} scouted</TableCell><TableCell>{r.prospects_contacted} contacted · {r.replies_received} replies</TableCell><TableCell>{r.attended_office ? "Present" : "Absent"}</TableCell><TableCell><StatusBadge status={r.status} /></TableCell><TableCell className="text-xs text-muted-foreground">{fmtDateTime(r.submitted_at)}</TableCell><TableCell><Link to="/reports/$id" params={{ id: r.id }} className="inline-flex items-center gap-1 text-sm font-medium text-success hover:underline"><Eye className="size-4" /> Open</Link></TableCell></TableRow><TableRow><TableCell colSpan={8} className="bg-muted/30">{changes.isLoading ? <Loading /> : changes.error ? <ErrorBox error={changes.error} /> : <ReportThread submittedAt={r.submitted_at} changes={(changes.data ?? []).filter((c) => c.report_id === r.id)} />}</TableCell></TableRow></Fragment>; })}</TableBody></Table> : <EmptyState title="No reports match" description="Try changing the dates, status or search text." />}
    </div>
    </div>
  </div>;
}

function ReportHistoryRoute() {
  const detail = useRouterState({ select: (state) => state.matches.some((match) => match.routeId === "/_app/reports/$id") });
  return detail ? <Outlet /> : <ReportHistory />;
}
