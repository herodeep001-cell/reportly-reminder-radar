import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ClipboardList, Clock3, Eye, MessageCircle, ShoppingBag, Users, Wallet } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe, useSettings } from "@/hooks/use-me";
import { useBalances, useOrders, useReports, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonAvatar, PersonChip, Section, StatCard, StatusBadge, pctChange } from "@/components/app/common";
import { RelationshipCards } from "@/components/app/relationship-cards";
import { Button } from "@/components/ui/button";
import { daysAgoISO, fmtDateTime, label, money, todayISO } from "@/lib/format";
import { orderValue } from "@/lib/finance";
import { stillToReport } from "@/lib/team-reporting";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard — Reportly" },
    { name: "description", content: "Your Reportly daily performance, orders, reporting status and team overview." },
    { property: "og:title", content: "Dashboard — Reportly" },
    { property: "og:description", content: "Daily performance, orders, reporting status and team overview." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Dashboard,
});

function Dashboard() {
  const me = useRequiredMe();
  const settings = useSettings();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  // Admin team reporting includes the leader's own report as well as active downline.
  const reportScopeIds = (me.isAdmin || me.isSuper) && ids !== undefined ? [...new Set([me.id, ...ids])] : ids;
  const ready = ids !== undefined;
  const today = todayISO();
  const since30 = daysAgoISO(29);
  const currency = settings.data?.reporting_currency ?? "GBP";
  const rates = (settings.data?.exchange_rates ?? {}) as Record<string, number>;
  const orders = useOrders({ userIds: ready ? reportScopeIds : undefined, since: since30 });
  const reports = useReports({ userIds: ready ? reportScopeIds : undefined, since: since30 });
  const balances = useBalances(me.id);
  const todayOrders = useOrders({ userIds: ready ? reportScopeIds : undefined, since: today });
  const todayReports = useReports({ userIds: ready ? reportScopeIds : undefined, since: today });
  const announcements = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(3);
      if (error) throw error;
      return data ?? [];
    },
  });
  const oversight = useQuery({
    queryKey: ["dashboard-oversight"],
    enabled: me.isSuper,
    queryFn: async () => {
      const [roles, apps, memberships, balances, evidence] = await Promise.all([
        supabase.from("user_roles").select("role"),
        supabase.from("team_leader_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("team_membership_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.rpc("member_balances"),
        supabase.from("scouting_evidence").select("id", { count: "exact", head: true }).eq("review_status", "unreviewed"),
      ]);
      if (roles.error || apps.error || memberships.error || balances.error || evidence.error) throw roles.error ?? apps.error ?? memberships.error ?? balances.error ?? evidence.error;
      const rows = balances.data ?? [];
      return {
        leaders: (roles.data ?? []).filter((r) => r.role === "admin").length,
        applications: apps.count ?? 0,
        memberships: memberships.count ?? 0,
        available: rows.reduce((a, b) => a + b.available, 0),
        outstanding: rows.reduce((a, b) => a + b.outstanding, 0),
        pendingTransactions: rows.reduce((a, b) => a + b.pending_count, 0),
        evidence: evidence.count ?? 0,
      };
    },
  });

  if (supervised.error) return <ErrorBox error={supervised.error} />;
  if (!ready || orders.isLoading || reports.isLoading) return <Loading />;
  if (orders.error || reports.error) return <ErrorBox error={orders.error ?? reports.error} />;

  const allOrders = orders.data ?? [];
  const allReports = reports.data ?? [];
  const todaysOrders = (todayOrders.data ?? []).filter((o) => o.order_date === today);
  const todaysReports = (todayReports.data ?? []).filter((r) => r.report_date === today);
  const myReport = todaysReports.find((r) => r.user_id === me.id);
  const todayValue = orderValue(todaysOrders, currency, rates);
  const completed = todaysOrders.filter((o) => o.status === "completed").length;
  const scouting = myReport?.prospects_scouted ?? 0;
  const manager = me.isSuper || me.isAdmin;
  const memberCount = manager ? reportScopeIds?.length ?? 0 : 1;
  const outstandingReports = Math.max(0, memberCount - new Set(todaysReports.map((r) => r.user_id)).size);
  const valueFor = (days: number) => orderValue(allOrders.filter((o) => o.order_date >= daysAgoISO(days - 1)), currency, rates);
  const recentValue = valueFor(7);
  const previousValue = orderValue(allOrders.filter((o) => o.order_date >= daysAgoISO(13) && o.order_date < daysAgoISO(6)), currency, rates);
  const chart = Array.from({ length: 14 }, (_, i) => {
    const date = daysAgoISO(13 - i);
    const os = allOrders.filter((o) => o.order_date === date);
    return { date: date.slice(5), value: orderValue(os, currency, rates), orders: os.length };
  });
  // A Team Leader reports too, so their own outstanding report is listed with the team's.
  const notReported = manager ? stillToReport(reportScopeIds ?? [], todayReports.data ?? [], today) : [];
  const recentReports = [...allReports].slice(0, 6);
  const person = (id: string) => people.data?.map.get(id);

  return (
    <div className="w-full min-w-0 space-y-7 overflow-x-clip">
      <section className="relative isolate overflow-hidden rounded-[1.35rem] bg-[linear-gradient(118deg,#111827_0%,#1e1b4b_54%,#172554_100%)] px-4 py-5 text-white shadow-[0_18px_48px_-24px_rgba(30,27,75,0.55)] sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full border-[46px] border-white/[0.045] after:absolute after:inset-5 after:rounded-full after:border after:border-white/[0.06]" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <PersonAvatar name={me.profile.legal_name} src={me.profile.avatar_url} className="size-14 shrink-0 border-2 border-white/15" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">{me.isSuper ? "Organisation control centre" : me.isAdmin ? "Team Leader workspace" : "Your daily command centre"}</p>
              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{me.isSuper ? "The organisation today" : me.isAdmin ? "Your team today" : `Welcome back, ${me.profile.nickname}`}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/70">
                {manager
                  ? <span>{memberCount} {me.isSuper ? "accounts overseen" : "team members"} · {todaysReports.filter((r) => r.user_id !== me.id).length} reported today · {notReported.length} still to report</span>
                  : <><StatusBadge status={me.profile.personal_status} /><span>{myReport ? `Report ${label(myReport.status).toLowerCase()} ${fmtDateTime(myReport.submitted_at)}` : "Today's report is still outstanding"}</span></>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {me.isSuper && <>
              <Button asChild className="bg-emerald-300 text-slate-950 hover:bg-emerald-200"><Link to="/approvals">Review approvals<ArrowRight /></Link></Button>
              <Button asChild variant="outline" className="border-white/20 bg-white/[0.04] text-white hover:bg-white/10 hover:text-white"><Link to="/people">All users</Link></Button>
            </>}
            {me.isAdmin && <>
              <Button asChild className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"><Link to="/team">Open my team<ArrowRight /></Link></Button>
              <Button asChild variant="outline" className="border-sidebar-foreground/25 bg-transparent text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"><Link to="/report" search={{ date: today }}>{myReport ? "My report" : "Submit my report"}</Link></Button>
            </>}
            {!manager && <Button asChild className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"><Link to="/report" search={{ date: today }}>{myReport ? "View today's report" : "Submit today's report"}<ArrowRight /></Link></Button>}
          </div>
        </div>
      </section>

      {announcements.data?.map((a) => (
        <div key={a.id} className="rounded-2xl border border-primary/15 bg-primary/[0.035] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organisation announcement · {fmtDateTime(a.created_at)}</p>
          <h2 className="mt-1 font-semibold">{a.title}</h2>
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{a.body}</p>
        </div>
      ))}

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard label={manager ? "Orders today" : "Today's orders"} value={todaysOrders.length} icon={<ShoppingBag />} hint={`${completed} completed`} />
        <StatCard label="Total order value" value={money(todayValue, currency)} icon={<Wallet />} hint="Recorded value, not cash collected" />
        <StatCard label={manager ? "Reports submitted" : "Prospects scouted"} value={manager ? todaysReports.length : scouting} icon={<ClipboardList />} hint={manager ? `${outstandingReports} outstanding` : `${myReport?.prospects_contacted ?? 0} contacted · ${myReport?.replies_received ?? 0} replies`} />
        <StatCard label={me.isSuper ? "Attendance today" : me.isAdmin ? "Team attendance" : "Available balance"} value={manager ? `${todaysReports.filter((r) => r.attended_office).length}/${memberCount}` : money(balances.data?.available, currency)} icon={manager ? <Users /> : <Wallet />} hint={manager ? "Present today" : `${money(balances.data?.outstanding, currency)} outstanding remittance`} />
      </div>

      {me.isSuper && oversight.data && <Section title="Organisation overview"><div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 xl:grid-cols-7">{([
        ["Active accounts", people.data?.list.filter((p) => p.account_status === "active").length ?? 0, "/people"],
        ["Team Leaders", oversight.data.leaders, "/teams"],
        ["Leader applications", oversight.data.applications, "/approvals"],
        ["Membership requests", oversight.data.memberships, "/approvals"],
        ["Evidence to review", oversight.data.evidence, "/evidence"],
        ["Pending transactions", oversight.data.pendingTransactions, "/finances"],
        ["Outstanding remittance", money(oversight.data.outstanding, currency), "/finances"],
      ] as const).map(([l, v, to]) => <Link key={l} to={to} className="min-w-0 rounded-xl border border-border/60 bg-card p-3 sm:p-3.5 transition-colors hover:border-primary/20 hover:bg-muted/40"><p className="break-words text-[11px] leading-4 text-muted-foreground sm:text-xs">{l}</p><p className="mt-1 break-words font-display text-base font-bold tabular-nums sm:text-lg">{v}</p></Link>)}</div><p className="mt-3 text-xs text-muted-foreground">Total available member balances: <b className="text-foreground">{money(oversight.data.available, currency)}</b></p></Section>}

      {manager && <Section title={`Still to report today · ${notReported.length}`} actions={<Button asChild variant="ghost" size="sm"><Link to={me.isSuper ? "/people" : "/team"}>{me.isSuper ? "All users" : "My team"}<ArrowRight /></Link></Button>}>
        {notReported.length ? <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-2 lg:grid-cols-3">{notReported.map((id) => { const p = person(id); return id === me.id
          ? <Link key={id} to="/report" search={{ date: today }} className="rounded-lg border border-primary/30 p-3 transition-colors hover:bg-muted/60"><PersonChip name="You" sub="Your own report is outstanding" src={me.profile.avatar_url} /></Link>
          : <Link key={id} to="/people/$id" params={{ id }} className="rounded-lg border p-3 transition-colors hover:bg-muted/60"><PersonChip name={p?.legal_name} sub={p?.nickname} src={p?.avatar_url} /></Link>; })}</div> : <EmptyState title="Everyone has reported today" description="Your report and all of your team's reports for today are in." />}
        {!memberCount && <p className="mt-3 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">You have no approved team members yet, so nobody else can appear here. <Link to="/team" className="font-medium text-foreground underline">Add a team member</Link> — they join once the Super Admin approves the request.</p>}
      </Section>}

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section className="min-w-0 overflow-hidden" title="Order value trend" actions={<span className="text-xs text-muted-foreground">Last 14 days · {currency}</span>}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                <defs><linearGradient id="orderFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} />
                <Tooltip formatter={(v) => [money(Number(v), currency), "Order value"]} contentStyle={{ borderRadius: 8, border: "1px solid var(--color-border)", background: "var(--color-card)" }} />
                <Area type="monotone" dataKey="value" stroke="var(--color-chart-1)" strokeWidth={2.5} fill="url(#orderFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-1 gap-2 border-t pt-3 text-center sm:grid-cols-3">
            {[3, 7, 30].map((d) => <div key={d} className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 sm:block sm:bg-transparent sm:px-0 sm:py-0"><p className="text-xs text-muted-foreground">Last {d} days</p><p className="min-w-0 truncate font-display text-sm font-bold sm:mt-1 sm:text-base">{money(valueFor(d), currency)}</p></div>)}
          </div>
        </Section>
        <Section className="min-w-0 overflow-hidden" title="Reporting pulse">
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3"><CheckCircle2 className="size-5 text-success" /><div className="flex-1"><p className="text-sm font-medium">7-day order performance</p><p className="text-xs text-muted-foreground">Compared with the previous 7 days</p></div><StatCardInline value={pctChange(recentValue, previousValue)} /></div>
            <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3"><Clock3 className="size-5 text-warning-foreground" /><div><p className="text-sm font-medium">{allReports.filter((r) => r.is_late).length} late reports</p><p className="text-xs text-muted-foreground">Across the last 30 days</p></div></div>
            <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3"><MessageCircle className="size-5 text-chart-3" /><div><p className="text-sm font-medium">{allReports.reduce((a, r) => a + r.replies_received, 0)} replies received</p><p className="text-xs text-muted-foreground">Across the last 30 days</p></div></div>
          </div>
          <Button asChild variant="outline" className="mt-4 w-full"><Link to="/analytics">Open full analytics<ArrowRight /></Link></Button>
        </Section>
      </div>

      {!manager && <RelationshipCards memberId={me.id} />}

      <Section className="min-w-0 overflow-hidden" title={me.isSuper ? "Latest reports across the organisation" : me.isAdmin ? "Recent team reports" : "My recent reports"} actions={<Button asChild variant="outline" size="sm" className="h-9 shrink-0 rounded-full px-3"><Link to="/reports">View all reports<ArrowRight className="ml-1 size-4" /></Link></Button>}>
        {recentReports.length ? <div className="grid w-full min-w-0 grid-cols-1 gap-3">{recentReports.map((r) => {
          const p = person(r.user_id);
          return <Link key={r.id} to="/reports/$id" params={{ id: r.id }} className="block w-full min-w-0 overflow-hidden rounded-xl border border-border/70 bg-background p-3.5 transition-colors hover:border-primary/25 hover:bg-muted/20 sm:p-4">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {manager && <div className="mb-2 min-w-0"><PersonChip name={p?.nickname} src={p?.avatar_url} /></div>}
                <p className="break-words text-sm font-semibold tabular-nums">{r.report_date}{r.is_late ? " · Late" : ""}</p>
              </div>
              <StatusBadge status={r.status} className="max-w-[45%] shrink-0" />
            </div>
            <div className="mt-3 grid min-w-0 grid-cols-3 gap-2">
              <div className="min-w-0 overflow-hidden rounded-lg bg-muted/60 px-2 py-2 sm:px-2.5"><p className="text-[10px] leading-4 text-muted-foreground sm:text-xs">Scouted</p><p className="mt-0.5 text-base font-semibold tabular-nums">{r.prospects_scouted}</p></div>
              <div className="min-w-0 overflow-hidden rounded-lg bg-muted/60 px-2 py-2 sm:px-2.5 sm:py-2"><p className="break-words text-[10px] leading-4 text-muted-foreground sm:text-xs">Replies</p><p className="mt-0.5 text-base font-semibold tabular-nums">{r.replies_received}</p></div>
              <div className="min-w-0 rounded-lg bg-muted/60 px-2.5 py-2"><p className="text-[10px] leading-4 text-muted-foreground sm:text-xs">Attendance</p><p className="mt-0.5 break-words text-xs font-semibold sm:text-sm">{r.attended_office ? "Present" : "Absent"}</p></div>
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-xs font-semibold text-primary">Open report <Eye className="size-3.5" /></div>
          </Link>;
        })}</div> : <EmptyState title="No reports in this period" description="Submitted daily reports will appear here." />}
      </Section>n>
    </div>
  );
}

function StatCardInline({ value }: { value: number }) {
  return <span className={value >= 0 ? "text-sm font-bold text-success" : "text-sm font-bold text-destructive"}>{value >= 0 ? "+" : ""}{value.toFixed(0)}%</span>;
}
