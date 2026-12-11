import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Fragment } from "react";
import { AccountRoleControl } from "@/components/app/account-role-control";
import { ReportThread } from "@/components/app/report-thread";
import { ROLE_LABELS } from "@/lib/account-roles";
import { ArrowLeft, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe, useSettings } from "@/hooks/use-me";
import { useBalances } from "@/hooks/use-data";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonAvatar, Section, StatCard, StatusBadge } from "@/components/app/common";
import { RelationshipCards } from "@/components/app/relationship-cards";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errMsg, fmtDate, fmtDateTime, label, money } from "@/lib/format";
import { openEvidence } from "@/lib/storage";

export const Route = createFileRoute("/_app/people/$id")({
  head: () => ({ meta: [{ title: "Member Account — Reportly" }, { name: "description", content: "Complete authorised member account, reports, orders, finances, feedback and permissions." }, { property: "og:title", content: "Member Account — Reportly" }, { property: "og:description", content: "Complete authorised member account history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PersonDetail,
});

function PersonDetail() {
  const { id } = Route.useParams();
  const me = useRequiredMe();
  const people = usePeople();
  const settings = useSettings();
  const qc = useQueryClient();
  const balances = useBalances(id);
  const [tab, setTab] = useState("overview");
  const q = useQuery({ queryKey: ["person-detail", id], queryFn: async () => {
    const [reports, orders, txns, feedback, evidence, activity, changes, access, roles, memberships] = await Promise.all([
      supabase.from("daily_reports").select("*").eq("user_id", id).order("report_date", { ascending: false }),
      supabase.from("orders").select("*").eq("user_id", id).order("order_date", { ascending: false }),
      supabase.from("financial_transactions").select("*").eq("user_id", id).order("created_at", { ascending: false }),
      supabase.from("feedback").select("*").eq("member_id", id).order("created_at", { ascending: false }),
      supabase.from("scouting_evidence").select("*").eq("user_id", id).order("created_at", { ascending: false }),
      supabase.from("activity_logs").select("*").eq("affected_user_id", id).order("created_at", { ascending: false }).limit(300),
      supabase.from("report_change_logs").select("*").eq("user_id", id).order("created_at", { ascending: false }),
      supabase.from("reporting_access_permissions").select("*").eq("member_id", id),
      supabase.from("user_roles").select("*").eq("user_id", id),
      supabase.from("team_memberships").select("*").eq("member_id", id).order("started_at", { ascending: false }),
    ]);
    return { reports: reports.data ?? [], orders: orders.data ?? [], txns: txns.data ?? [], feedback: feedback.data ?? [], evidence: evidence.data ?? [], activity: activity.data ?? [], changes: changes.data ?? [], access: access.data ?? [], roles: roles.data ?? [], memberships: memberships.data ?? [] };
  } });
  const p = people.data?.map.get(id);
  async function accountStatus(status: string) { const { error } = await supabase.from("profiles").update({ account_status: status }).eq("id", id); if (error) toast.error(errMsg(error)); else { toast.success(`Account ${status}`); qc.invalidateQueries({ queryKey: ["people"] }); } }
  if (q.isLoading || people.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!p || !q.data) return <EmptyState title="Account not found or not authorised" />;
  const d = q.data;
  const currency = settings.data?.reporting_currency ?? "GBP";
  return <div className="space-y-5">
    <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to={me.isSuper ? "/people" : "/team"}><ArrowLeft /> Back</Link></Button>
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:p-5"><PersonAvatar name={p.legal_name} src={p.avatar_url} className="size-20" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{p.legal_name}</h1><StatusBadge status={p.account_status} /></div><p className="text-muted-foreground">“{p.nickname}” · {p.email}</p><p className="mt-1 text-xs text-muted-foreground">Joined {fmtDate(p.created_at)} · {d.roles.map((r) => ROLE_LABELS[r.role]).join(", ")}</p></div><div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"><AccountRoleControl userId={id} role={d.roles.some((r) => r.role === "super_admin") ? "super_admin" : d.roles.some((r) => r.role === "admin") ? "admin" : "member"} />{me.isSuper && <Button className="w-full sm:w-auto" variant={p.account_status === "active" ? "destructive" : "default"} onClick={() => accountStatus(p.account_status === "active" ? "suspended" : "active")}>{p.account_status === "active" ? "Suspend account" : "Reactivate account"}</Button>}</div></div>
    <Tabs value={tab} onValueChange={setTab}><TabsList className="h-auto w-full max-w-full justify-start overflow-x-auto flex-nowrap gap-1">{["overview", "relationships", "reports", "orders", "finances", "evidence", "feedback", "activity", "permissions"].map((t) => <TabsTrigger key={t} value={t} className="shrink-0">{label(t)}</TabsTrigger>)}</TabsList>
      <TabsContent value="overview" className="mt-4 space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><StatCard label="Reports" value={d.reports.length} /><StatCard label="Orders" value={d.orders.length} /><StatCard label="Available balance" value={money(balances.data?.available, currency)} /><StatCard label="Outstanding remittance" value={money(balances.data?.outstanding, currency)} /></div><Section title="Profile"><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Legal name</dt><dd className="font-medium">{p.legal_name}</dd></div><div><dt className="text-muted-foreground">Nickname</dt><dd className="font-medium">{p.nickname}</dd></div><div><dt className="text-muted-foreground">Email</dt><dd>{p.email}</dd></div><div><dt className="text-muted-foreground">Personal status</dt><dd><StatusBadge status={p.personal_status} /></dd></div></dl></Section><RelationshipCards memberId={id} /></TabsContent>
      <TabsContent value="relationships" className="mt-4 space-y-4"><RelationshipCards memberId={id} /><Section title="Team membership history">{d.memberships.length ? d.memberships.map((m) => <div key={m.id} className="mb-2 flex justify-between rounded border p-3 text-sm"><span>{people.data?.map.get(m.leader_id)?.legal_name ?? m.leader_id}</span><span>{fmtDate(m.started_at)} – {m.active ? "Active" : fmtDate(m.ended_at)}</span></div>) : <EmptyState title="No team memberships" />}</Section></TabsContent>
      <TabsContent value="reports" className="mt-4"><RecordSection title="Daily reports" rows={d.reports.length} export={<ExportMenu name={`${p.nickname}-reports`} rows={() => d.reports.map((r) => ({ Date: r.report_date, Status: r.status, Scouted: r.prospects_scouted, Contacted: r.prospects_contacted, Replies: r.replies_received, Attended: r.attended_office }))} />}>{d.reports.length ? <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Prospects</TableHead><TableHead>Attendance</TableHead><TableHead /></TableRow></TableHeader><TableBody>{d.reports.map((r) => <Fragment key={r.id}><TableRow><TableCell>{r.report_date}</TableCell><TableCell><StatusBadge status={r.status} /></TableCell><TableCell>{r.prospects_scouted} / {r.prospects_contacted} / {r.replies_received}</TableCell><TableCell>{r.attended_office ? "Present" : "Absent"}</TableCell><TableCell><Link to="/reports/$id" params={{ id: r.id }} className="text-success hover:underline">Open</Link></TableCell></TableRow><TableRow><TableCell colSpan={5}><ReportThread submittedAt={r.submitted_at} changes={d.changes.filter((c) => c.report_id === r.id)} /></TableCell></TableRow></Fragment>)}</TableBody></Table> : <EmptyState title="No reports" />}</RecordSection></TabsContent>
      <TabsContent value="orders" className="mt-4"><RecordSection title="Orders" rows={d.orders.length} export={<ExportMenu name={`${p.nickname}-orders`} rows={() => d.orders.map((o) => ({ ID: o.id, Date: o.order_date, Client: o.client_name, Service: o.service, Amount: o.amount, Currency: o.currency, Status: o.status, Payment: o.payment_status }))} />}>{d.orders.length ? <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Client</TableHead><TableHead>Value</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{d.orders.map((o) => <TableRow key={o.id}><TableCell>{o.order_date}</TableCell><TableCell>{o.client_name}<p className="text-xs text-muted-foreground">{o.service}</p></TableCell><TableCell>{money(o.amount, o.currency)}</TableCell><TableCell><StatusBadge status={o.status} /></TableCell></TableRow>)}</TableBody></Table> : <EmptyState title="No orders" />}</RecordSection></TabsContent>
      <TabsContent value="finances" className="mt-4 space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><StatCard label="Allocated" value={money(balances.data?.allocated, currency)} /><StatCard label="Received" value={money(balances.data?.received, currency)} /><StatCard label="Available" value={money(balances.data?.available, currency)} /><StatCard label="Outstanding" value={money(balances.data?.outstanding, currency)} /></div><RecordSection title="Financial transactions" rows={d.txns.length} export={<ExportMenu name={`${p.nickname}-transactions`} rows={() => d.txns.map((t) => ({ ID: t.id, Date: t.txn_date, Type: t.type, Amount: t.amount, Currency: t.currency, Status: t.status, Description: t.description }))} />}>{d.txns.length ? d.txns.map((t) => <div key={t.id} className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm"><div><p className="font-medium">{label(t.type)} · {money(t.amount, t.currency)}</p><p className="text-xs text-muted-foreground">{t.txn_date} · {t.description}</p></div><StatusBadge status={t.status} /></div>) : <EmptyState title="No transactions" />}</RecordSection></TabsContent>
      <TabsContent value="evidence" className="mt-4"><RecordSection title="Scouting evidence" rows={d.evidence.length}>{d.evidence.length ? d.evidence.map((e) => <div key={e.id} className="mb-2 flex items-center gap-2 rounded border p-3 text-sm"><Paperclip className="size-4" /><button className="flex-1 text-left hover:underline" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}>{e.file_name}</button><StatusBadge status={e.review_status} /></div>) : <EmptyState title="No scouting evidence" />}</RecordSection></TabsContent>
      <TabsContent value="feedback" className="mt-4"><RecordSection title="Feedback history" rows={d.feedback.length}>{d.feedback.length ? d.feedback.map((f) => <div key={f.id} className="mb-3 rounded border p-3"><p className="font-medium">{label(f.period)} · {f.rating}/5</p><p className="mt-1 text-sm">{f.positives}</p><p className="mt-1 text-sm text-muted-foreground">{f.improvements}</p><p className="mt-1 text-xs text-muted-foreground">{f.author_name} · {fmtDateTime(f.created_at)}</p></div>) : <EmptyState title="No feedback" />}</RecordSection></TabsContent>
      <TabsContent value="activity" className="mt-4"><RecordSection title="Activity history" rows={d.activity.length}>{d.activity.length ? d.activity.map((a) => <div key={a.id} className="mb-2 rounded border p-3 text-sm"><p className="font-medium">{label(a.action)}</p><p className="text-xs text-muted-foreground">{a.table_name} · {a.record_id} · {fmtDateTime(a.created_at)}</p></div>) : <EmptyState title="No activity records visible" />}</RecordSection></TabsContent>
      <TabsContent value="permissions" className="mt-4"><RecordSection title="Reporting access permissions" rows={d.access.length}>{d.access.length ? d.access.map((a) => <div key={a.id} className="mb-2 rounded border p-3 text-sm"><p className="font-medium">{people.data?.map.get(a.grantee_id)?.legal_name ?? a.grantee_id}</p><p className="mt-1">{a.scopes.map(label).join(", ")}</p><p className="mt-1 text-xs text-muted-foreground">{a.active ? `Active since ${fmtDate(a.approved_at)}` : `Revoked ${fmtDate(a.revoked_at)}`}</p></div>) : <EmptyState title="No additional reporting access" />}</RecordSection></TabsContent>
    </Tabs>
  </div>;
}

function RecordSection({ title, rows, export: action, children }: { title: string; rows: number; export?: React.ReactNode; children: React.ReactNode }) { return <Section title={`${title} · ${rows}`} actions={action}>{children}</Section>; }
