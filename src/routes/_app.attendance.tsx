import { createFileRoute, Link } from "@tanstack/react-router";
import { UserCheck, UserX, Users } from "lucide-react";
import { z } from "zod";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { useReports, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip, StatCard } from "@/components/app/common";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { daysAgoISO } from "@/lib/format";

export const Route = createFileRoute("/_app/attendance")({
  validateSearch: z.object({ from: z.string().optional(), to: z.string().optional() }),
  head: () => ({ meta: [{ title: "Attendance — Reportly" }, { name: "description", content: "Office attendance, absence reasons and reporting-linked attendance history." }, { property: "og:title", content: "Attendance — Reportly" }, { property: "og:description", content: "Office attendance and absence history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AttendancePage,
});

function AttendancePage() {
  const me = useRequiredMe();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  const reports = useReports({ userIds: ids, since: daysAgoISO(89) });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const rows = (reports.data ?? []).filter((r) => (!search.from || r.report_date >= search.from) && (!search.to || r.report_date <= search.to));
  if (ids === undefined || reports.isLoading) return <Loading />;
  if (reports.error) return <ErrorBox error={reports.error} />;
  const present = rows.filter((r) => r.attended_office).length;
  return <div className="space-y-5"><PageHeader title="Office Attendance" description="Attendance recorded through daily reports, including every reason for absence." actions={<ExportMenu name="reportly-attendance" disabled={!rows.length} rows={() => rows.map((r) => ({ Date: r.report_date, Member: people.data?.map.get(r.user_id)?.legal_name, Attended: r.attended_office, AbsenceReason: r.absence_reason, Report: r.id }))} />} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Present records" value={present} icon={<UserCheck />} /><StatCard label="Absence records" value={rows.length - present} icon={<UserX />} /><StatCard label="Attendance rate" value={`${rows.length ? Math.round(present / rows.length * 100) : 0}%`} icon={<Users />} /></div>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Input className="min-w-0" type="date" aria-label="From date" value={search.from ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, from: e.target.value || undefined }) })} /><Input className="min-w-0" type="date" aria-label="To date" value={search.to ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, to: e.target.value || undefined }) })} /></div>
    <div className="overflow-x-auto rounded-lg border bg-card">{rows.length ? <><Table className="hidden min-w-[680px] md:table"><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Member</TableHead><TableHead>Attendance</TableHead><TableHead>Absence reason</TableHead><TableHead /></TableRow></TableHeader><TableBody>{rows.map((r) => { const p = people.data?.map.get(r.user_id); return <TableRow key={r.id}><TableCell>{r.report_date}</TableCell><TableCell><PersonChip name={p?.legal_name} sub={p?.nickname} src={p?.avatar_url} /></TableCell><TableCell className={r.attended_office ? "font-medium text-success" : "font-medium text-destructive"}>{r.attended_office ? "Present" : "Absent"}</TableCell><TableCell>{r.absence_reason || "—"}</TableCell><TableCell><Link to="/reports/$id" params={{ id: r.id }} className="text-success hover:underline">Open report</Link></TableCell></TableRow>; })}</TableBody></Table><div className="space-y-3 p-3 md:hidden">{rows.map((r) => { const p = people.data?.map.get(r.user_id); return <article key={r.id} className="rounded-xl border p-3"><div className="flex items-center justify-between gap-3"><p className="font-semibold">{r.report_date}</p><span className={r.attended_office ? "font-medium text-success" : "font-medium text-destructive"}>{r.attended_office ? "Present" : "Absent"}</span></div><div className="mt-2"><PersonChip name={p?.legal_name} sub={p?.nickname} src={p?.avatar_url}/></div>{!r.attended_office && <p className="mt-2 text-sm text-muted-foreground break-words">{r.absence_reason || "No reason supplied"}</p>}<Link className="mt-3 inline-block text-sm text-success hover:underline" to="/reports/$id" params={{id:r.id}}>Open report</Link></article>;})}</div></> : <EmptyState title="No attendance records match" />}</div>
  </div>;
}
