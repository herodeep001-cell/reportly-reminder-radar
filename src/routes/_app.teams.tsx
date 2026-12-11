import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useTeams } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatCard, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { errMsg, fmtDate } from "@/lib/format";

export const Route = createFileRoute("/_app/teams")({
  head: () => ({ meta: [{ title: "Team Management — Reportly" }, { name: "description", content: "Organisation-wide Team Leaders, approved memberships and team history." }, { property: "og:title", content: "Team Management — Reportly" }, { property: "og:description", content: "Organisation-wide team membership management." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: TeamsPage,
});

function TeamsPage() {
  const people = usePeople();
  const teams = useTeams();
  const qc = useQueryClient();
  const leaders = [...new Set((teams.data ?? []).map((t) => t.leader_id))];
  async function end(id: string) { if (!window.confirm("End this membership? Its history will be preserved.")) return; const { error } = await supabase.rpc("end_team_membership", { _id: id }); if (error) toast.error(errMsg(error)); else { toast.success("Membership ended"); qc.invalidateQueries({ queryKey: ["teams"] }); } }
  if (teams.isLoading) return <Loading />;
  if (teams.error) return <ErrorBox error={teams.error} />;
  return <div className="space-y-5"><PageHeader title="Team Management" description="Every active Team Leader and approved downline member. Membership changes preserve their history." actions={<Button className="w-full sm:w-auto" asChild><Link to="/approvals">Review membership requests</Link></Button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="Active Team Leaders" value={leaders.length} icon={<UsersRound />} /><StatCard label="Active memberships" value={teams.data?.length ?? 0} /><StatCard label="Unassigned active accounts" value={Math.max(0, (people.data?.list.filter((p) => p.account_status === "active").length ?? 0) - (teams.data?.length ?? 0) - leaders.length)} /></div>
    {leaders.length ? leaders.map((id) => { const leader = people.data?.map.get(id); const members = teams.data?.filter((t) => t.leader_id === id) ?? []; return <Section key={id} title={`${leader?.legal_name ?? "Team Leader"} · ${members.length} members`} actions={<Button asChild variant="outline" size="sm"><Link to="/people/$id" params={{ id }}>Open leader account</Link></Button>}><div className="mb-4 min-w-0"><PersonChip name={leader?.legal_name} sub={`${leader?.nickname} · ${leader?.email}`} src={leader?.avatar_url} /></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{members.map((m) => { const p = people.data?.map.get(m.member_id); return <div key={m.id} className="min-w-0 rounded-lg border p-3"><PersonChip name={p?.legal_name} sub={`${p?.nickname} · since ${fmtDate(m.started_at)}`} src={p?.avatar_url} /><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><StatusBadge status={m.active ? "active" : "ended"} /><Button variant="ghost" size="sm" onClick={() => end(m.id)}>End membership</Button></div><Button asChild variant="outline" size="sm" className="mt-2 w-full"><Link to="/people/$id" params={{ id: m.member_id }}>Open member</Link></Button></div>; })}</div></Section>; }) : <EmptyState title="No active teams" description="Approve a membership request to create the first active team." />}
  </div>;
}
