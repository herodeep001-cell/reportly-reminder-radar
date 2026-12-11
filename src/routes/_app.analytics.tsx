import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { z } from "zod";
import { Activity, CheckCircle2, ClipboardCheck, MessageCircle, ShoppingBag, Users } from "lucide-react";
import { usePeople, useRequiredMe, useSettings } from "@/hooks/use-me";
import { useOrders, useReports, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, Loading, PageHeader, Section, StatCard, pctChange } from "@/components/app/common";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { daysAgoISO, money } from "@/lib/format";
import { orderValue } from "@/lib/finance";

export const Route = createFileRoute("/_app/analytics")({
  validateSearch: z.object({ period: z.enum(["7", "30", "90"]).optional() }),
  head: () => ({ meta: [{ title: "Performance Analytics — Reportly" }, { name: "description", content: "Interactive order, prospecting, attendance and reporting consistency analytics." }, { property: "og:title", content: "Performance Analytics — Reportly" }, { property: "og:description", content: "Order, prospecting, attendance and reporting trends." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const me = useRequiredMe();
  const people = usePeople();
  const settings = useSettings();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const days = Number(search.period ?? "30");
  const since = daysAgoISO(days - 1);
  const previousSince = daysAgoISO(days * 2 - 1);
  const orders = useOrders({ userIds: ids, since: previousSince });
  const reports = useReports({ userIds: ids, since: previousSince });
  const currency = settings.data?.reporting_currency ?? "GBP";
  const rates = (settings.data?.exchange_rates ?? {}) as Record<string, number>;
  if (ids === undefined || orders.isLoading || reports.isLoading) return <Loading />;
  if (orders.error || reports.error) return <ErrorBox error={orders.error ?? reports.error} />;
  const currentOrders = (orders.data ?? []).filter((o) => o.order_date >= since);
  const previousOrders = (orders.data ?? []).filter((o) => o.order_date < since);
  const currentReports = (reports.data ?? []).filter((r) => r.report_date >= since);
  const previousReports = (reports.data ?? []).filter((r) => r.report_date < since);
  const currentValue = orderValue(currentOrders, currency, rates);
  const previousValue = orderValue(previousOrders, currency, rates);
  const expected = Math.max(1, days * (ids?.length || 1));
  const chart = Array.from({ length: days }, (_, i) => {
    const date = daysAgoISO(days - 1 - i);
    const os = currentOrders.filter((o) => o.order_date === date);
    const rs = currentReports.filter((r) => r.report_date === date);
    return { date: date.slice(5), value: orderValue(os, currency, rates), orders: os.length, completed: os.filter((o) => o.status === "completed").length, scouted: rs.reduce((a, r) => a + r.prospects_scouted, 0), contacted: rs.reduce((a, r) => a + r.prospects_contacted, 0), replies: rs.reduce((a, r) => a + r.replies_received, 0), attendance: rs.filter((r) => r.attended_office).length, reports: rs.length };
  });
  const scouted = currentReports.reduce((a, r) => a + r.prospects_scouted, 0);
  const prevScouted = previousReports.reduce((a, r) => a + r.prospects_scouted, 0);
  return <div className="space-y-5">
    <PageHeader title={me.isSuper ? "Organisation Analytics" : me.isAdmin ? "Team Analytics" : "My Analytics"} description="Actual database records, with each period compared against the previous equivalent period." actions={<Select value={String(days)} onValueChange={(v) => navigate({ search: { period: v as "7" | "30" | "90" } })}><SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="7">Last 7 days</SelectItem><SelectItem value="30">Last 30 days</SelectItem><SelectItem value="90">Last 3 months</SelectItem></SelectContent></Select>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Order value" value={money(currentValue, currency)} trend={pctChange(currentValue, previousValue)} icon={<Activity />} hint="vs previous period" />
      <StatCard label="Order volume" value={currentOrders.length} trend={pctChange(currentOrders.length, previousOrders.length)} icon={<ShoppingBag />} hint={`${currentOrders.filter((o) => o.status === "completed").length} completed`} />
      <StatCard label="Prospects scouted" value={scouted} trend={pctChange(scouted, prevScouted)} icon={<Users />} hint={`${currentReports.reduce((a, r) => a + r.prospects_contacted, 0)} contacted`} />
      <StatCard label="Reporting consistency" value={`${Math.min(100, Math.round(currentReports.length / expected * 100))}%`} icon={<ClipboardCheck />} hint={`${currentReports.length} of ${expected} expected reports`} />
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Order value and volume"><Chart data={chart} type="line" dataKey="value" name="Order value" currency={currency} secondKey="orders" /></Section>
      <Section title="Completed and pending orders"><Chart data={chart} type="bar" dataKey="completed" name="Completed" secondKey="orders" secondName="Total orders" /></Section>
      <Section title="Prospecting activity"><Chart data={chart} type="bar" dataKey="scouted" name="Scouted" secondKey="contacted" secondName="Contacted" /></Section>
      <Section title="Replies received"><Chart data={chart} type="line" dataKey="replies" name="Replies" /></Section>
      <Section title="Office attendance"><Chart data={chart} type="bar" dataKey="attendance" name="People present" secondKey="reports" secondName="Reports submitted" /></Section>
      <Section title="Reporting consistency"><Chart data={chart} type="line" dataKey="reports" name="Reports submitted" /></Section>
    </div>
    {!currentOrders.length && !currentReports.length && <EmptyState title="No activity in this period" description="Choose a wider period or submit a daily report with orders." />}
    <Section title="Member comparison"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(ids ?? []).map((id) => { const p = people.data?.map.get(id); const os = currentOrders.filter((o) => o.user_id === id); const rs = currentReports.filter((r) => r.user_id === id); return <div key={id} className="rounded-lg border p-3"><p className="font-medium">{p?.nickname ?? "Unknown member"}</p><p className="mt-1 text-sm text-muted-foreground">{os.length} orders · {money(orderValue(os, currency, rates), currency)}</p><div className="mt-2 flex gap-3 text-xs"><span className="flex items-center gap-1"><CheckCircle2 className="size-3 text-success" />{rs.length} reports</span><span className="flex items-center gap-1"><MessageCircle className="size-3 text-chart-3" />{rs.reduce((a, r) => a + r.replies_received, 0)} replies</span></div></div>; })}</div></Section>
  </div>;
}

type ChartDatum = Record<string, string | number>;
function Chart({ data, type, dataKey, name, secondKey, secondName, currency }: { data: ChartDatum[]; type: "line" | "bar"; dataKey: string; name: string; secondKey?: string; secondName?: string; currency?: string }) {
  const tooltip = <Tooltip formatter={(v, n) => [n === name && currency ? money(Number(v), currency) : Number(v), n]} contentStyle={{ borderRadius: 8, border: "1px solid var(--color-border)", background: "var(--color-card)" }} />;
  return <div className="h-64"><ResponsiveContainer width="100%" height="100%">{type === "line" ? <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--color-border)" /><XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={10} interval={data.length > 35 ? 13 : data.length > 10 ? 4 : 0} /><YAxis tickLine={false} axisLine={false} fontSize={10} width={40} />{tooltip}<Line name={name} type="monotone" dataKey={dataKey} stroke="var(--color-chart-1)" strokeWidth={2.5} dot={false} />{secondKey && <Line name={secondName ?? secondKey} type="monotone" dataKey={secondKey} stroke="var(--color-chart-2)" strokeWidth={2} dot={false} />}</LineChart> : <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--color-border)" /><XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={10} interval={data.length > 35 ? 13 : data.length > 10 ? 4 : 0} /><YAxis tickLine={false} axisLine={false} fontSize={10} width={32} />{tooltip}<Bar name={name} dataKey={dataKey} fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} />{secondKey && <Bar name={secondName ?? secondKey} dataKey={secondKey} fill="var(--color-chart-2)" radius={[3, 3, 0, 0]} />}</BarChart>}</ResponsiveContainer></div>;
}
