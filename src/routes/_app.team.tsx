import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MailPlus, Search, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe, useTeams } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatCard } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDate } from "@/lib/format";

export const Route = createFileRoute("/_app/team")({
  head: () => ({ meta: [{ title: "My Team — Reportly" }, { name: "description", content: "Manage approved team members and request new team memberships." }, { property: "og:title", content: "My Team — Reportly" }, { property: "og:description", content: "Approved team members and membership requests." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: TeamPage,
});

function TeamPage() {
  const me = useRequiredMe();
  const people = usePeople();
  const teams = useTeams();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const requests = useQuery({ queryKey: ["membership-requests", me.id], queryFn: async () => { const { data, error } = await supabase.from("team_membership_requests").select("*").eq("leader_id", me.id).order("requested_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  const members = (teams.data ?? []).filter((t) => t.leader_id === me.id).map((t) => ({ ...t, person: people.data?.map.get(t.member_id) })).filter((t) => !q || `${t.person?.legal_name} ${t.person?.nickname} ${t.person?.email}`.toLowerCase().includes(q.toLowerCase()));
  async function requestMember() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("find_member_by_email", { _email: email.trim() }); if (error) throw error;
      const member = data?.[0]; if (!member) throw new Error("No active Reportly account uses that email address");
      if (member.has_team) throw new Error("That member already belongs to an active team");
      const { error: e } = await supabase.from("team_membership_requests").insert({ leader_id: me.id, leader_name: me.profile.legal_name, member_id: member.id, member_name: member.legal_name, member_email: member.email, note: note || null }); if (e) throw e;
      toast.success("Membership request sent to the Super Admin"); setOpen(false); setEmail(""); setNote(""); qc.invalidateQueries({ queryKey: ["membership-requests"] });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  async function remove(id: string) { if (!window.confirm("End this team membership? The history will be preserved.")) return; const { error } = await supabase.rpc("end_team_membership", { _id: id }); if (error) toast.error(errMsg(error)); else { toast.success("Membership ended"); qc.invalidateQueries({ queryKey: ["teams"] }); } }
  if (teams.error || people.error || requests.error) return <ErrorBox error={teams.error ?? people.error ?? requests.error} />;
  if (teams.isLoading || people.isLoading || requests.isLoading) return <Loading />;
  return <div className="mx-auto w-full max-w-6xl space-y-8 pb-6">
    <PageHeader title="My Team" description="Your approved downline. New members require Super Admin approval before they join." actions={<Button className="min-h-11 w-full sm:w-auto" onClick={() => setOpen(true)}><MailPlus /> Add team member</Button>} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Approved members" value={members.length} /><StatCard label="Pending requests" value={requests.data?.filter((r) => r.status === "pending").length ?? 0} /><StatCard label="Available accounts" value={people.data?.list.filter((p) => p.account_status === "active").length ?? 0} hint="Visible active accounts" /></div>
    <div className="relative max-w-lg"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search your team" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <Section title={`Approved downline · ${members.length}`}>{members.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{members.map((m) => <div key={m.id} className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"><div className="flex items-start justify-between gap-2"><PersonChip name={m.person?.legal_name} sub={`${m.person?.nickname} · ${m.person?.email}`} src={m.person?.avatar_url} /><Button variant="ghost" size="icon" aria-label={`Remove ${m.person?.nickname}`} onClick={() => remove(m.id)}><UserMinus className="size-4" /></Button></div><p className="mt-3 text-xs text-muted-foreground">Member since {fmtDate(m.started_at)}</p><Button asChild size="sm" variant="outline" className="mt-3 w-full"><Link to="/people/$id" params={{ id: m.member_id }}>Open complete profile</Link></Button></div>)}</div> : <EmptyState title="No approved team members" description="Request a member by email; the Super Admin will review the request." />}</Section>
    <Section title="Membership request history">{requests.data?.length ? <div className="space-y-2">{requests.data.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card p-4 text-sm transition-colors hover:bg-muted/20"><div><p className="font-medium">{r.member_name}</p><p className="text-xs text-muted-foreground">{r.member_email} · {fmtDate(r.requested_at)}</p></div><span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${r.status === "approved" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700" : r.status === "pending" ? "border-amber-500/25 bg-amber-500/10 text-amber-700" : "border-border bg-muted text-muted-foreground"}`}>{r.status}</span></div>)}</div> : <EmptyState title="No requests yet" />}</Section>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-h-[90vh]"><DialogHeader><DialogTitle>Request a team member</DialogTitle><DialogDescription>Enter the email attached to an existing active Reportly account.</DialogDescription></DialogHeader><div className="space-y-1.5"><Label>Member email</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div><div className="space-y-1.5"><Label>Note for the Super Admin</Label><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!email.trim() || busy} onClick={requestMember}>Send request</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
