import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ClipboardCheck, Crown, Users, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatCard, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDateTime } from "@/lib/format";

export const Route = createFileRoute("/_app/approvals")({
  head: () => ({ meta: [{ title: "Pending Approvals — Reportly" }, { name: "description", content: "Review Team Leader applications and team membership requests." }, { property: "og:title", content: "Pending Approvals — Reportly" }, { property: "og:description", content: "Team Leader and membership approvals." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  useRequiredMe();
  const people = usePeople();
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["approval-centre"], queryFn: async () => { const [apps, requests] = await Promise.all([supabase.from("team_leader_applications").select("*").order("created_at", { ascending: false }), supabase.from("team_membership_requests").select("*").order("requested_at", { ascending: false })]); if (apps.error) throw apps.error; if (requests.error) throw requests.error; return { apps: apps.data ?? [], requests: requests.data ?? [] }; } });
  async function review(kind: "leader" | "membership", id: string, approve: boolean) { setBusy(true); const fn = kind === "leader" ? "review_team_leader_application" : "review_membership_request"; const { error } = await supabase.rpc(fn, { _id: id, _approve: approve, ...(notes[id] ? { _note: notes[id] } : {}) }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success(approve ? "Request approved" : "Request rejected with history preserved"); qc.invalidateQueries(); }
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const pendingApps = q.data?.apps.filter((a) => a.status === "pending") ?? [];
  const pendingRequests = q.data?.requests.filter((r) => r.status === "pending") ?? [];
  return <div className="space-y-5"><PageHeader title="Pending Approvals" description="Review Team Leader applications and membership requests. Approval and rejection records are never deleted." />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Team Leader applications" value={pendingApps.length} icon={<Crown />} /><StatCard label="Membership requests" value={pendingRequests.length} icon={<Users />} /><StatCard label="Total awaiting review" value={pendingApps.length + pendingRequests.length} icon={<ClipboardCheck />} /></div>
    <Section title={`Team Leader applications · ${pendingApps.length} pending`}>{q.data?.apps.length ? q.data.apps.map((a) => { const p = people.data?.map.get(a.user_id); return <div key={a.id} className="mb-4 rounded-lg border p-4 last:mb-0"><div className="flex flex-wrap items-start justify-between gap-3"><PersonChip name={p?.legal_name} sub={`${p?.nickname} · ${p?.email}`} src={p?.avatar_url} /><div className="flex items-center gap-2"><StatusBadge status={a.status} /><span className="text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</span></div></div><div className="mt-3 grid gap-2 text-sm md:grid-cols-2"><p><b>Reason:</b> {a.reason}</p><p><b>Experience:</b> {a.experience || "Not provided"}</p></div>{a.message && <p className="mt-2 text-sm text-muted-foreground">{a.message}</p>}{a.status === "pending" ? <div className="mt-3"><Textarea placeholder="Review note (recommended for rejection)" value={notes[a.id] ?? ""} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} /><div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button className="w-full sm:w-auto" variant="destructive" disabled={busy} onClick={() => review("leader", a.id, false)}><X /> Reject</Button><Button className="w-full sm:w-auto" disabled={busy} onClick={() => review("leader", a.id, true)}><Check /> Approve Team Leader</Button></div></div> : a.review_note && <p className="mt-2 rounded bg-muted p-2 text-sm">Review note: {a.review_note}</p>}</div>; }) : <EmptyState title="No Team Leader applications" />}</Section>
    <Section title={`Team membership requests · ${pendingRequests.length} pending`}>{q.data?.requests.length ? q.data.requests.map((r) => { const member = people.data?.map.get(r.member_id); const leader = people.data?.map.get(r.leader_id); return <div key={r.id} className="mb-4 rounded-lg border p-4 last:mb-0"><div className="grid gap-3 sm:grid-cols-2"><div><p className="mb-2 text-xs uppercase text-muted-foreground">Member</p><PersonChip name={member?.legal_name ?? r.member_name} sub={r.member_email ?? ""} src={member?.avatar_url} /></div><div><p className="mb-2 text-xs uppercase text-muted-foreground">Requested Team Leader</p><PersonChip name={leader?.legal_name ?? r.leader_name} sub={leader?.email} src={leader?.avatar_url} /></div></div><div className="mt-2 flex items-center gap-2"><StatusBadge status={r.status} /><span className="text-xs text-muted-foreground">{fmtDateTime(r.requested_at)}</span></div>{r.note && <p className="mt-2 text-sm">{r.note}</p>}{r.status === "pending" ? <div className="mt-3"><Textarea placeholder="Review note" value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} /><div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="destructive" disabled={busy} onClick={() => review("membership", r.id, false)}><X /> Reject</Button><Button disabled={busy} onClick={() => review("membership", r.id, true)}><Check /> Approve membership</Button></div></div> : r.review_note && <p className="mt-2 rounded bg-muted p-2 text-sm">Review note: {r.review_note}</p>}</div>; }) : <EmptyState title="No membership requests" />}</Section>
    <Button asChild variant="outline"><Link to="/access">Manage reporting access approvals</Link></Button>
  </div>;
}
