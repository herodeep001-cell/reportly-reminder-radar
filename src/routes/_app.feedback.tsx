import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MessageSquarePlus, Star } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { daysAgoISO, errMsg, fmtDate, fmtDateTime, label, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_app/feedback")({
  validateSearch: z.object({ period: z.string().optional() }),
  head: () => ({ meta: [{ title: "Feedback & Evaluations — Reportly" }, { name: "description", content: "Daily, weekly and monthly performance feedback and evaluation history." }, { property: "og:title", content: "Feedback & Evaluations — Reportly" }, { property: "og:description", content: "Performance feedback and evaluation history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: FeedbackPage,
});

function FeedbackPage() {
  const me = useRequiredMe();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ member: "", period: "weekly", start: daysAgoISO(6), end: todayISO(), rating: "4", positives: "", improvements: "", remarks: "" });
  const q = useQuery({ queryKey: ["feedback", ids], enabled: ids !== undefined, queryFn: async () => { let query = supabase.from("feedback").select("*").order("created_at", { ascending: false }); if (ids) query = query.in("member_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]); const { data, error } = await query; if (error) throw error; return data ?? []; } });
  const rows = (q.data ?? []).filter((f) => !search.period || search.period === "all" || f.period === search.period);
  async function submit() {
    if (!form.member) return;
    setBusy(true);
    const { error } = await supabase.from("feedback").insert({ member_id: form.member, author_id: me.id, author_name: me.profile.legal_name, period: form.period as "daily" | "weekly" | "monthly", period_start: form.start, period_end: form.end, rating: Number(form.rating), positives: form.positives || null, improvements: form.improvements || null, remarks: form.remarks || null });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Feedback saved and member notified"); setOpen(false); qc.invalidateQueries({ queryKey: ["feedback"] });
  }
  if (ids === undefined || q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const manager = me.isSuper || me.isAdmin;
  return <div className="space-y-5">
    <PageHeader title={manager ? "Feedback & Evaluations" : "My Feedback"} description="Daily, weekly and monthly evaluations remain in the permanent performance history." actions={manager ? <Button onClick={() => { setForm({ ...form, member: ids?.[0] ?? "" }); setOpen(true); }}><MessageSquarePlus /> New evaluation</Button> : undefined} />
    <Tabs value={search.period ?? "all"} onValueChange={(v) => navigate({ search: { period: v === "all" ? undefined : v } })}><TabsList><TabsTrigger value="all">All feedback</TabsTrigger><TabsTrigger value="daily">Daily</TabsTrigger><TabsTrigger value="weekly">Weekly</TabsTrigger><TabsTrigger value="monthly">Monthly</TabsTrigger></TabsList></Tabs>
    {rows.length ? <div className="space-y-4">{rows.map((f) => { const p = people.data?.map.get(f.member_id); return <Section key={f.id} title={`${label(f.period)} evaluation · ${fmtDate(f.period_start)} – ${fmtDate(f.period_end)}`} actions={<div className="flex items-center gap-1 text-warning-foreground">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`size-4 ${i < f.rating ? "fill-warning" : "opacity-30"}`} />)}</div>}><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><PersonChip name={p?.legal_name} sub={`${p?.nickname ?? "Member"} · evaluated by ${f.author_name}`} src={p?.avatar_url} /><span className="text-xs text-muted-foreground">{fmtDateTime(f.created_at)}</span></div><div className="grid gap-3 md:grid-cols-2"><div className="rounded-lg bg-success/5 p-3"><p className="text-sm font-semibold text-success">Positive observations</p><p className="mt-1 whitespace-pre-wrap text-sm">{f.positives || "None recorded"}</p></div><div className="rounded-lg bg-warning/10 p-3"><p className="text-sm font-semibold text-warning-foreground">Areas for improvement</p><p className="mt-1 whitespace-pre-wrap text-sm">{f.improvements || "None recorded"}</p></div></div>{f.remarks && <p className="mt-3 rounded-lg bg-muted p-3 text-sm"><b>Additional remarks:</b> {f.remarks}</p>}<div className="mt-3"><StatusBadge status={`${f.rating} out of 5`} /></div></Section>; })}</div> : <EmptyState title="No evaluations in this view" description={manager ? "Create an evaluation to recognise progress and guide improvement." : "Your Team Leader’s feedback will appear here."} />}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto sm:max-h-[90vh]"><DialogHeader><DialogTitle>New performance evaluation</DialogTitle><DialogDescription>The member will receive an in-app notification.</DialogDescription></DialogHeader><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Member</Label><Select value={form.member} onValueChange={(v) => setForm({ ...form, member: v })}><SelectTrigger><SelectValue placeholder="Choose member" /></SelectTrigger><SelectContent>{(people.data?.list ?? []).filter((p) => ids?.includes(p.id)).map((p) => <SelectItem key={p.id} value={p.id}>{p.legal_name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Category</Label><Select value={form.period} onValueChange={(v) => setForm({ ...form, period: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["daily", "weekly", "monthly"].map((p) => <SelectItem key={p} value={p}>{label(p)} remark</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Period start</Label><Input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div><div className="space-y-1.5"><Label>Period end</Label><Input type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></div><div className="space-y-1.5 sm:col-span-2"><Label>Performance rating</Label><Select value={form.rating} onValueChange={(v) => setForm({ ...form, rating: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n} out of 5</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Positive observations</Label><Textarea value={form.positives} onChange={(e) => setForm({ ...form, positives: e.target.value })} /></div><div className="space-y-1.5"><Label>Areas for improvement</Label><Textarea value={form.improvements} onChange={(e) => setForm({ ...form, improvements: e.target.value })} /></div><div className="space-y-1.5 sm:col-span-2"><Label>Additional remarks</Label><Textarea value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></div></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button className="w-full sm:w-auto" disabled={!form.member || busy} onClick={submit}>Submit feedback</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
