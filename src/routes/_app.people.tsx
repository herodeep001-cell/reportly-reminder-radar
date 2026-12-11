import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AccountRoleControl } from "@/components/app/account-role-control";
import { ROLE_LABELS } from "@/lib/account-roles";
import { Search, UserRoundCheck, UsersRound } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe, useTeams } from "@/hooks/use-me";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip, StatusBadge } from "@/components/app/common";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate } from "@/lib/format";

export const Route = createFileRoute("/_app/people")({
  validateSearch: z.object({ q: z.string().optional(), status: z.string().optional() }),
  head: () => ({ meta: [{ title: "All Users — Reportly" }, { name: "description", content: "Search and manage Reportly accounts, roles, teams and account status." }, { property: "og:title", content: "All Users — Reportly" }, { property: "og:description", content: "Reportly accounts, roles, teams and account status." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PeoplePageRoute,
});

function PeoplePage() {
  useRequiredMe();
  const people = usePeople();
  const teams = useTeams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const roles = useQuery({ queryKey: ["all-roles"], queryFn: async () => { const { data, error } = await supabase.from("user_roles").select("*"); if (error) throw error; return data ?? []; } });
  const relationships = useQuery({ queryKey: ["all-relationships"], queryFn: async () => { const { data, error } = await supabase.from("member_relationships").select("*"); if (error) throw error; return data ?? []; } });
  const rows = (people.data?.list ?? []).filter((p) => {
    const rel = relationships.data?.filter((r) => r.member_id === p.id).map((r) => r.entered_name).join(" ") ?? "";
    return (!search.q || `${p.legal_name} ${p.nickname} ${p.email} ${rel}`.toLowerCase().includes(search.q.toLowerCase())) && (!search.status || search.status === "all" || p.account_status === search.status);
  });
  if (people.error || roles.error || relationships.error || teams.error) return <ErrorBox error={people.error ?? roles.error ?? relationships.error ?? teams.error} />;
  if (people.isLoading || roles.isLoading || relationships.isLoading || teams.isLoading) return <Loading />;
  return <div>
    <PageHeader title="All Users" description="Search by legal name, nickname, email, Sponsor or Team Leader. Open an account for its complete history." actions={<ExportMenu name="reportly-users" disabled={!rows.length} rows={() => rows.map((p) => ({ ID: p.id, LegalName: p.legal_name, Nickname: p.nickname, Email: p.email, AccountStatus: p.account_status, PersonalStatus: p.personal_status, Joined: p.created_at, Roles: roles.data?.filter((r) => r.user_id === p.id).map((r) => r.role).join(", ") }))} />} />
    <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="rounded-lg border bg-card p-4"><UsersRound className="size-5 text-success" /><p className="mt-2 text-2xl font-bold">{people.data?.list.length ?? 0}</p><p className="text-xs text-muted-foreground">Registered users</p></div><div className="rounded-lg border bg-card p-4"><UserRoundCheck className="size-5 text-success" /><p className="mt-2 text-2xl font-bold">{people.data?.list.filter((p) => p.account_status === "active").length ?? 0}</p><p className="text-xs text-muted-foreground">Active accounts</p></div><div className="rounded-lg border bg-card p-4"><p className="mt-2 text-2xl font-bold">{roles.data?.filter((r) => r.role === "admin").length ?? 0}</p><p className="text-xs text-muted-foreground">Team Leaders</p></div></div>
    <div className="mb-4 flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search legal name, nickname, email, Sponsor or Team Leader" value={search.q ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, q: e.target.value || undefined }) })} /></div><Select value={search.status ?? "all"} onValueChange={(v) => navigate({ search: (p) => ({ ...p, status: v === "all" ? undefined : v }) })}><SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All accounts</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="suspended">Suspended</SelectItem></SelectContent></Select></div>
    <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-[0_2px_12px_-8px_rgba(15,23,42,0.16)]">{rows.length ? <><Table className="hidden min-w-[850px] md:table"><TableHeader><TableRow><TableHead>Member</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Team Leader</TableHead><TableHead>Account</TableHead><TableHead>Joined</TableHead><TableHead /></TableRow></TableHeader><TableBody>{rows.map((p) => { const role = roles.data?.find((r) => r.user_id === p.id && r.role === "super_admin")?.role ?? roles.data?.find((r) => r.user_id === p.id && r.role === "admin")?.role ?? "member"; const leaderId = teams.data?.find((t) => t.member_id === p.id)?.leader_id; return <TableRow key={p.id}><TableCell><PersonChip name={p.legal_name} sub={p.nickname} src={p.avatar_url} /></TableCell><TableCell>{p.email}</TableCell><TableCell className="capitalize">{ROLE_LABELS[role]}</TableCell><TableCell>{people.data?.map.get(leaderId ?? "")?.nickname ?? "—"}</TableCell><TableCell><StatusBadge status={p.account_status} /></TableCell><TableCell>{fmtDate(p.created_at)}</TableCell><TableCell><div className="flex flex-wrap items-center gap-2"><AccountRoleControl userId={p.id} role={role} /><Link to="/people/$id" params={{ id: p.id }} className="font-medium text-success hover:underline">Open account</Link></div></TableCell></TableRow>; })}</TableBody></Table><div className="space-y-3 p-3 md:hidden">{rows.map((p) => { const role = roles.data?.find((r) => r.user_id === p.id && r.role === "super_admin")?.role ?? roles.data?.find((r) => r.user_id === p.id && r.role === "admin")?.role ?? "member"; const leaderId = teams.data?.find((t) => t.member_id === p.id)?.leader_id; return <article key={p.id} className="rounded-xl border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><PersonChip name={p.legal_name} sub={p.nickname} src={p.avatar_url}/><p className="mt-2 break-all text-sm text-muted-foreground">{p.email}</p></div><StatusBadge status={p.account_status}/></div><div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div><p className="text-xs text-muted-foreground">Role</p><p>{ROLE_LABELS[role]}</p></div><div><p className="text-xs text-muted-foreground">Team leader</p><p>{people.data?.map.get(leaderId ?? "")?.nickname ?? "—"}</p></div><div><p className="text-xs text-muted-foreground">Joined</p><p>{fmtDate(p.created_at)}</p></div></div><div className="mt-3 flex flex-wrap items-center gap-2"><AccountRoleControl userId={p.id} role={role}/><Link to="/people/$id" params={{id:p.id}} className="font-medium text-success hover:underline">Open account</Link></div></article>;})}</div></> : <EmptyState title="No accounts match" />}</div>
  </div>;
}

function PeoplePageRoute() {
  const detail = useRouterState({ select: (state) => state.matches.some((match) => match.routeId === "/_app/people/$id") });
  return detail ? <Outlet /> : <PeoplePage />;
}
