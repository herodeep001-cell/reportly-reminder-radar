import { figureHidden } from "@/lib/team-reporting";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Medal, Trophy } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useRequiredMe, useSettings } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonAvatar, Section } from "@/components/app/common";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { daysAgoISO, money } from "@/lib/format";
import { PERIODS } from "@/lib/format";

export const Route = createFileRoute("/_app/top-earners")({
  validateSearch: z.object({ period: z.string().optional() }),
  head: () => ({ meta: [{ title: "Top Earners — Reportly" }, { name: "description", content: "Live member rankings by qualifying recorded order value, excluding refunded orders." }, { property: "og:title", content: "Top Earners — Reportly" }, { property: "og:description", content: "Live rankings by qualifying recorded order value." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: TopEarners,
});

function TopEarners() {
  const me = useRequiredMe();
  const settings = useSettings();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const period = search.period ?? "7d";
  const selected = PERIODS.find((p) => p.key === period);
  const since = period === "all" ? undefined : daysAgoISO(selected?.days ?? 6);
  const q = useQuery({ queryKey: ["top-earners", since ?? "all"], queryFn: async () => { const { data, error } = await supabase.rpc("get_top_earners", since ? { _since: since } : {}); if (error) throw error; return data ?? []; } });
  const currency = settings.data?.reporting_currency ?? "GBP";
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const rows = q.data ?? [];
  return <div className="relative space-y-5 print:hidden">
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 hidden select-none overflow-hidden opacity-[0.055] sm:block" style={{ backgroundImage: `repeating-linear-gradient(-28deg, transparent 0 145px, rgba(80,80,80,.7) 146px, transparent 147px 290px)` }}>
      <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-x-24 gap-y-36 -rotate-[28deg] text-xs font-semibold tracking-[0.22em] text-foreground">{Array.from({ length: 24 }, (_, i) => <span key={i}>{me.profile.nickname} · REPORTLY · {new Date().toLocaleDateString()}</span>)}</div>
    </div>
    <PageHeader title="Top Earners" description="Ranked by recorded order value, never by cash collected. You see positions for everyone, and figures only for accounts you are allowed to view. Refunded orders are excluded and rankings cannot be edited manually." actions={<Select value={period} onValueChange={(v) => navigate({ search: { period: v } })}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent>{PERIODS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}<SelectItem value="all">All time</SelectItem></SelectContent></Select>} />
    {rows.length >= 3 && <div className="grid items-end gap-3 sm:grid-cols-3">{[rows[1], rows[0], rows[2]].map((r, i) => { if (!r) return null; const rank = [2, 1, 3][i]; return <div key={r.user_id} className={`rounded-xl border bg-card p-5 text-center ${rank === 1 ? "border-warning/50 bg-warning/5 sm:-translate-y-3" : ""}`}><div className="relative mx-auto w-fit"><PersonAvatar name={r.nickname} src={r.avatar_url} className="size-16" /><span className="absolute -bottom-1 -right-1 rounded-full bg-primary p-1.5 text-primary-foreground">{rank === 1 ? <Crown className="size-4" /> : <Medal className="size-4" />}</span></div><p className="mt-3 font-display text-lg font-bold">{r.nickname}</p>{figureHidden(r.total_value) ? <p className="mt-1 text-xs text-muted-foreground">Figures are private</p> : <><p className="mt-1 text-xl font-bold text-success">{money(r.total_value, currency)}</p><p className="text-xs text-muted-foreground">{r.order_count} orders · {r.completed_count} completed</p></>}</div>; })}</div>}
    <Section title={`Leaderboard · ${selected?.label ?? "All time"}`} actions={<Trophy className="size-5 text-warning-foreground" />}>
      {rows.length ? <><div className="space-y-3 md:hidden">{rows.map((r, i) => <article key={r.user_id} className="flex items-center gap-3 rounded-xl border bg-background p-3"><span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i < 3 ? "bg-warning/15 text-warning-foreground" : "bg-muted"}`}>{i + 1}</span><PersonAvatar name={r.nickname} src={r.avatar_url} className="size-10 shrink-0" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{r.nickname}</p><p className="text-xs text-muted-foreground">{r.order_count} orders · {r.completed_count} completed</p></div><div className="shrink-0 text-right">{figureHidden(r.total_value) ? <p className="text-xs text-muted-foreground">Private</p> : <p className="font-bold text-success">{money(r.total_value, currency)}</p>}</div></article>)}</div><div className="hidden overflow-x-auto md:block"><Table className="min-w-[620px]"><TableHeader><TableRow><TableHead>Position</TableHead><TableHead>Member</TableHead><TableHead>Total order value</TableHead><TableHead>Orders</TableHead><TableHead>Completed</TableHead></TableRow></TableHeader><TableBody>{rows.map((r, i) => <TableRow key={r.user_id}><TableCell><span className={`inline-flex size-7 items-center justify-center rounded-full font-bold ${i < 3 ? "bg-warning/15 text-warning-foreground" : "bg-muted"}`}>{i + 1}</span></TableCell><TableCell><div className="flex items-center gap-2"><PersonAvatar name={r.nickname} src={r.avatar_url} /><span className="font-medium">{r.nickname}</span></div></TableCell>{figureHidden(r.total_value) ? <TableCell colSpan={3} className="text-xs text-muted-foreground">Private</TableCell> : <><TableCell className="font-bold text-success">{money(r.total_value, currency)}</TableCell><TableCell>{r.order_count}</TableCell><TableCell>{r.completed_count}</TableCell></>}</TableRow>)}</TableBody></Table></div></> : <EmptyState title="No qualifying orders yet" description="Rankings will appear automatically when orders are recorded in this period." />}
    </Section>
    <p className="text-xs text-muted-foreground">All totals display in {currency}. Other currencies use the organisation’s documented exchange-rate settings; client details and private transactions are never shown here.</p>
  </div>;
}
