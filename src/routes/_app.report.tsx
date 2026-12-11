import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Plus, Trash2, Upload } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useRequiredMe } from "@/hooks/use-me";
import { OrderReceiptProof, saveOrderReceipt } from "@/components/app/order-receipt-proof";
import { useSupervisedIds } from "@/hooks/use-data";
import { PageHeader, Section, StatusBadge, Loading } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { errMsg, label, money, todayISO, fmtDateTime } from "@/lib/format";
import { uploadEvidence, openEvidence } from "@/lib/storage";
import { CURRENCIES, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/report-options";

export const Route = createFileRoute("/_app/report")({
  validateSearch: z.object({ date: z.string().optional() }),
  head: () => ({ meta: [{ title: "Daily Report — Reportly" }, { name: "description", content: "Submit orders, scouting proof, attendance and downline performance in your daily report." }, { property: "og:title", content: "Daily Report — Reportly" }, { property: "og:description", content: "Submit your complete Reportly daily report." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DailyReport,
});

type Report = Tables<"daily_reports">;
interface DraftOrder {
  key: string; client_name: string; service: string; amount: string; currency: string;
  payment_method: (typeof PAYMENT_METHODS)[number]; payment_status: (typeof PAYMENT_STATUSES)[number]; status: (typeof ORDER_STATUSES)[number]; notes: string; receipt: File | null;
}
const blankOrder = (cur: string): DraftOrder => ({ key: Math.random().toString(36).slice(2), client_name: "", service: "", amount: "", currency: cur, payment_method: "bank_transfer", payment_status: "unpaid", status: "new", notes: "", receipt: null });

function DailyReport() {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const date = search.date ?? todayISO();

  const settings = useQuery({ queryKey: ["settings"], queryFn: async () => (await supabase.from("organisation_settings").select("*").eq("id", 1).single()).data });
  const cur = settings.data?.reporting_currency ?? "GBP";

  const existing = useQuery({
    queryKey: ["my-report", me.id, date],
    queryFn: async () => {
      const { data: r, error: reportError } = await supabase.from("daily_reports").select("*").eq("user_id", me.id).eq("report_date", date).maybeSingle();
      if (reportError) throw reportError;
      const [ev, ord] = await Promise.all([
        r ? supabase.from("scouting_evidence").select("*").eq("report_id", r.id).order("created_at") : Promise.resolve({ data: [] as Tables<"scouting_evidence">[], error: null }),
        supabase.from("orders").select("*").eq("user_id", me.id).eq("order_date", date).order("created_at"),
      ]);
      if (ev.error || ord.error) throw ev.error ?? ord.error;
      return { report: r as Report | null, evidence: ev.data ?? [], orders: ord.data ?? [] };
    },
  });

  const [f, setF] = useState({ prospects_scouted: "", prospects_contacted: "", replies_received: "", scouting_notes: "", attended: "", absence_reason: "", general_notes: "", edit_reason: "" });
  const [manual, setManual] = useState({ attended: "", with_orders: "", orders: "", completed: "", submitted: "", missed: "" });
  const [orders, setOrders] = useState<DraftOrder[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const report = existing.data?.report ?? null;
  useEffect(() => {
    if (!existing.data) return;
    const r = existing.data.report;
    setF({
      prospects_scouted: r ? String(r.prospects_scouted) : "",
      prospects_contacted: r ? String(r.prospects_contacted) : "",
      replies_received: r ? String(r.replies_received) : "",
      scouting_notes: r?.scouting_notes ?? "",
      attended: r ? (r.attended_office ? "yes" : "no") : "",
      absence_reason: r?.absence_reason ?? "",
      general_notes: r?.general_notes ?? "",
      edit_reason: "",
    });
    const dm = (r?.downline_manual ?? {}) as Record<string, unknown>;
    setManual({ attended: String(dm["attended"] ?? ""), with_orders: String(dm["with_orders"] ?? ""), orders: String(dm["orders"] ?? ""), completed: String(dm["completed"] ?? ""), submitted: String(dm["submitted"] ?? ""), missed: String(dm["missed"] ?? "") });
    setOrders([]); setFiles([]); setConfirm(false);
  }, [existing.data]);

  // Downline figures computed from approved team records (Team Leaders only).
  const team = useSupervisedIds(me.isAdmin ? me : null);
  const downline = useQuery({
    queryKey: ["downline-day", team.data, date],
    enabled: me.isAdmin && !!team.data,
    queryFn: async () => {
      const ids = team.data!.length ? team.data! : ["00000000-0000-0000-0000-000000000000"];
      const [repResult, orderResult] = await Promise.all([
        supabase.from("daily_reports").select("user_id, attended_office").in("user_id", ids).eq("report_date", date),
        supabase.from("orders").select("user_id, status").in("user_id", ids).eq("order_date", date),
      ]);
      if (repResult.error || orderResult.error) throw repResult.error ?? orderResult.error;
      const r = repResult.data ?? [], o = orderResult.data ?? [];
      return {
        members: team.data!.length,
        attended: r.filter((x) => x.attended_office).length,
        with_orders: new Set(o.map((x) => x.user_id)).size,
        orders: o.length,
        completed: o.filter((x) => x.status === "completed").length,
        submitted: r.length,
        missed: team.data!.length - r.length,
      };
    },
  });

  const totalNew = useMemo(() => orders.reduce((a, o) => a + (o.currency === cur ? Number(o.amount || 0) : 0), 0), [orders, cur]);
  const existingOrders = existing.data?.orders ?? [];
  const evidenceCount = (existing.data?.evidence.length ?? 0) + files.length;
  const n = (s: string) => s !== "" && Number.isInteger(Number(s)) && Number(s) >= 0;
  const ordersValid = orders.every((o) => o.client_name.trim() && o.service.trim() && Number(o.amount) > 0);
  const ready = n(f.prospects_scouted) && n(f.prospects_contacted) && n(f.replies_received) && (f.attended === "yes" || (f.attended === "no" && f.absence_reason.trim())) && evidenceCount > 0 && confirm && ordersValid && (!report || f.edit_reason.trim());

  async function submit() {
    if (!ready) return;
    setBusy(true);
    try {
      const payload = {
        prospects_scouted: Number(f.prospects_scouted), prospects_contacted: Number(f.prospects_contacted), replies_received: Number(f.replies_received),
        scouting_notes: f.scouting_notes || null, attended_office: f.attended === "yes", absence_reason: f.attended === "no" ? f.absence_reason : null,
        general_notes: f.general_notes || null, authenticity_confirmed: true,
        downline_manual: me.isAdmin ? Object.fromEntries(Object.entries(manual).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])) : null,
      };
      let rid: string;
      if (report) {
        const { error } = await supabase.from("daily_reports").update({ ...payload, last_edit_reason: f.edit_reason }).eq("id", report.id);
        if (error) throw error;
        rid = report.id;
      } else {
        const { data, error } = await supabase.from("daily_reports").insert({ ...payload, user_id: me.id, report_date: date }).select("id").single();
        if (error) throw error;
        rid = data.id;
      }
      for (const file of files) {
        const path = await uploadEvidence(me.id, `scouting/${rid}`, file);
        const { error } = await supabase.from("scouting_evidence").insert({ report_id: rid, user_id: me.id, file_path: path, file_name: file.name, authenticity_confirmed: true });
        if (error) throw error;
      }
      for (const o of orders) {
        const { data, error } = await supabase.from("orders").insert({
          user_id: me.id, report_id: rid, order_date: date, client_name: o.client_name.trim(), service: o.service.trim(), amount: Number(o.amount),
          currency: o.currency, payment_method: o.payment_method, payment_status: o.payment_status, status: o.status, notes: o.notes || null,
        }).select("id").single();
        if (error) throw error;
        if (o.receipt) await saveOrderReceipt(data.id, me.id, o.receipt);
      }
      toast.success(report ? "Report updated — change history saved" : "Report submitted");
      qc.invalidateQueries();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  if (existing.isLoading) return <Loading text="Loading your report…" />;
  if (existing.error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">Unable to load this report. Please retry. {existing.error instanceof Error ? existing.error.message : ""}</div>;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-28 sm:space-y-8 sm:pb-6">
      <PageHeader
        title="Daily Report"
        description={report ? `Submitted ${fmtDateTime(report.submitted_at)} · version ${report.version}` : "Fill in every section, then submit before the deadline."}
        actions={
          <>
            <Input type="date" aria-label="Report date" value={date} max={todayISO()} onChange={(e) => navigate({ search: { date: e.target.value } })} className="w-full sm:w-auto" />
            {report && <StatusBadge status={report.status} />}
            {report && <Button asChild variant="outline" size="sm"><Link to="/reports/$id" params={{ id: report.id }}>View history</Link></Button>}
          </>
        }
      />

      <Section title="A · Orders received">
        {existingOrders.length > 0 && (
          <div className="mb-5 space-y-2 text-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Already recorded for this date</p>
            {existingOrders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
                <span className="min-w-0 truncate">{o.client_name} · {o.service}</span>
                <span className="flex items-center gap-2"><StatusBadge status={o.status} /><b>{money(o.amount, o.currency)}</b></span><div className="w-full"><OrderReceiptProof orderId={o.id} userId={me.id} /></div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Change statuses and add delivery proof on the <Link to="/orders" className="underline">Orders</Link> page.</p>
          </div>
        )}
        <div className="space-y-3">
          {orders.map((o, i) => (
            <div key={o.key} className="grid gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:grid-cols-4">
              <Input placeholder="Client name" value={o.client_name} onChange={(e) => upd(i, { client_name: e.target.value })} />
              <Input placeholder="Service ordered" value={o.service} onChange={(e) => upd(i, { service: e.target.value })} />
              <div className="flex gap-2">
                <Input type="number" min="0" step="0.01" placeholder="Amount" value={o.amount} onChange={(e) => upd(i, { amount: e.target.value })} />
                <Sel value={o.currency} options={CURRENCIES} onChange={(v) => upd(i, { currency: v })} raw className="w-24" />
              </div>
              <Sel value={o.payment_method} options={PAYMENT_METHODS} onChange={(v) => upd(i, { payment_method: v as DraftOrder["payment_method"] })} />
              <Sel value={o.payment_status} options={PAYMENT_STATUSES} onChange={(v) => upd(i, { payment_status: v as DraftOrder["payment_status"] })} />
              <Sel value={o.status} options={ORDER_STATUSES} onChange={(v) => upd(i, { status: v as DraftOrder["status"] })} />
              <Input placeholder="Notes (optional)" value={o.notes} onChange={(e) => upd(i, { notes: e.target.value })} />
              <div className="space-y-1.5 sm:col-span-3"><Label htmlFor={`draft-receipt-${o.key}`}>Proof of order received</Label><Input id={`draft-receipt-${o.key}`} type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => upd(i, { receipt: e.target.files?.[0] ?? null })} /></div>
              <Button variant="ghost" size="sm" onClick={() => setOrders(orders.filter((_, j) => j !== i))}><Trash2 className="size-4" /> Remove</Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" size="sm" onClick={() => setOrders([...orders, blankOrder(cur)])}><Plus className="size-4" /> Add order</Button>
            <p className="text-sm text-muted-foreground">
              Orders today: <b className="text-foreground">{existingOrders.length + orders.length}</b> · New value: <b className="text-foreground">{money(totalNew, cur)}</b>
            </p>
          </div>
        </div>
      </Section>

      <Section title="D · Scouting report">
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label="Prospects scouted today" v={f.prospects_scouted} on={(v) => setF({ ...f, prospects_scouted: v })} />
        </div>
        <div className="mt-3 space-y-1.5"><Label htmlFor="scouting-notes">Scouting notes</Label><Textarea id="scouting-notes" value={f.scouting_notes} onChange={(e) => setF({ ...f, scouting_notes: e.target.value })} /></div>
        <div className="mt-4 space-y-2">
          <Label>Screenshot proof (JPG, PNG or PDF) — required</Label>
          {existing.data?.evidence.map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 rounded-xl border-border/70 bg-card px-3 py-2.5 text-sm">
              <Button variant="link" size="sm" className="min-w-0 justify-start truncate px-0" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}>{e.file_name ?? "Screenshot"}</Button>
              <StatusBadge status={e.review_status} />
            </div>
          ))}
          {files.map((file, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl border border-dashed border-border/70 px-3 py-2.5 text-sm">
              <span className="truncate">{file.name}</span>
              <Button variant="ghost" size="sm" onClick={() => setFiles(files.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
            <Upload className="size-4" /> Add screenshots
            <input type="file" multiple accept="image/jpeg,image/png,application/pdf" className="hidden" onChange={(e) => {
              const list = Array.from(e.target.files ?? []);
              const bad = list.find((x) => !["image/jpeg", "image/png", "application/pdf"].includes(x.type) || x.size > 20 * 1024 * 1024);
              if (bad) { toast.error(`${bad.name}: JPG, PNG or PDF up to 20 MB only`); return; }
              setFiles([...files, ...list]);
              e.target.value = "";
            }} />
          </Label>
        </div>
        <div className="mt-4 rounded-2xl border border-warning/30 bg-warning/5 p-5 text-sm">
          <p className="flex items-center gap-2 font-bold"><AlertTriangle className="size-4" /> PROOF AUTHENTICITY NOTICE</p>
          <p className="mt-2">Please upload genuine screenshots of your actual scouting activities.</p>
          <p className="mt-2">AI-generated, manipulated or misleading images are not accepted as proof. Submitting false evidence may result in disciplinary action.</p>
          <p className="mt-2">By submitting this evidence, you confirm that it is authentic and represents your actual work.</p>
          <label className="mt-3 flex items-center gap-2 font-medium">
            <Checkbox checked={confirm} onCheckedChange={(v) => setConfirm(v === true)} /> I confirm that my submitted proof is genuine and authentic.
          </label>
        </div>
      </Section>

      <Section title="E · Prospecting report">
        <div className="grid gap-4 sm:grid-cols-2">
          <Num label="Prospects contacted today" v={f.prospects_contacted} on={(v) => setF({ ...f, prospects_contacted: v })} />
          <Num label="Replies received" v={f.replies_received} on={(v) => setF({ ...f, replies_received: v })} />
        </div>
      </Section>

      <Section title="F · Office attendance">
        <Label>Did you attend the office today?</Label>
        <RadioGroup value={f.attended} onValueChange={(v) => setF({ ...f, attended: v })} className="mt-2 flex gap-6">
          <label className="flex items-center gap-2"><RadioGroupItem value="yes" /> Yes</label>
          <label className="flex items-center gap-2"><RadioGroupItem value="no" /> No</label>
        </RadioGroup>
        {f.attended === "no" && <div className="mt-3 space-y-1.5"><Label>Reason for absence (required)</Label><Textarea value={f.absence_reason} onChange={(e) => setF({ ...f, absence_reason: e.target.value })} /></div>}
      </Section>

      {me.isAdmin && (
        <Section title="G · Downline performance">
          <p className="mb-3 text-xs text-muted-foreground">System figures come from your approved members' records. Manual figures are optional and labelled as such.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {([["attended", "Attended the office"], ["with_orders", "Members who received orders"], ["orders", "Orders received"], ["completed", "Orders completed"], ["submitted", "Submitted their reports"], ["missed", "Failed to submit"]] as const).map(([k, l]) => (
              <div key={k} className="rounded-xl border-border/70 bg-card p-4">
                <p className="text-sm font-medium">{l}</p>
                <p className="mt-1 text-xs text-muted-foreground">System-calculated: <b className="text-foreground">{downline.data ? downline.data[k] : "…"}</b></p>
                <Input className="mt-2" type="number" min="0" placeholder="Manual figure (optional)" value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} />
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="General notes">
        <Textarea value={f.general_notes} onChange={(e) => setF({ ...f, general_notes: e.target.value })} placeholder="Anything else your Team Leader should know" />
        {report && <div className="mt-3 space-y-1.5"><Label>Reason for this change (required when editing)</Label><Input value={f.edit_reason} onChange={(e) => setF({ ...f, edit_reason: e.target.value })} /></div>}
      </Section>

      <div className="sticky bottom-[4.5rem] z-20 -mx-3 flex flex-col items-stretch justify-between gap-3 border-t border-border/70 bg-background/95 px-3 py-3 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.25)] backdrop-blur-xl sm:bottom-0 sm:-mx-6 sm:flex-row sm:items-center sm:px-6">
        {!ready && <p className="text-xs text-muted-foreground">Complete every required field, add proof and tick the confirmation to submit.</p>}
        <Button className="min-h-11 w-full sm:w-auto" onClick={submit} disabled={!ready || busy}>{busy ? "Saving…" : report ? "Save changes" : "Submit report"}</Button>
      </div>
    </div>
  );

  function upd(i: number, p: Partial<DraftOrder>) {
    setOrders(orders.map((o, j) => (j === i ? { ...o, ...p } : o)));
  }
}

function Num({ label: l, v, on }: { label: string; v: string; on: (v: string) => void }) {
  return <div className="space-y-1.5"><Label htmlFor={l}>{l}</Label><Input id={l} type="number" min="0" step="1" value={v} onChange={(e) => on(e.target.value)} /></div>;
}

function Sel({ value, options, onChange, raw, className }: { value: string; options: readonly string[]; onChange: (v: string) => void; raw?: boolean; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className ?? "w-full"}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{raw ? o : label(o)}</SelectItem>)}</SelectContent>
    </Select>
  );
}
