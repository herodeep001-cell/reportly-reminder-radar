import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Paperclip, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { OrderReceiptProof } from "@/components/app/order-receipt-proof";
import { useOrders, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/report-options";
import { daysAgoISO, errMsg, fmtDate, label, money, todayISO } from "@/lib/format";
import { openEvidence, uploadEvidence } from "@/lib/storage";

export const Route = createFileRoute("/_app/orders")({
  validateSearch: z.object({ q: z.string().optional(), status: z.string().optional() }),
  head: () => ({ meta: [{ title: "Orders — Reportly" }, { name: "description", content: "Track orders, payment and delivery status, status history and proof of delivery." }, { property: "og:title", content: "Orders — Reportly" }, { property: "og:description", content: "Order records, status history and delivery proof." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: OrdersPage,
});
type Order = Tables<"orders">;

function OrdersPage() {
  const me = useRequiredMe();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  const orders = useOrders({ userIds: ids, since: daysAgoISO(89) });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [selected, setSelected] = useState<Order | null>(null);
  const rows = (orders.data ?? []).filter((o) => (!search.q || `${o.client_name} ${o.service} ${o.id}`.toLowerCase().includes(search.q.toLowerCase())) && (!search.status || search.status === "all" || o.status === search.status));
  if (orders.isLoading || ids === undefined) return <Loading />;
  if (orders.error) return <ErrorBox error={orders.error} />;
  return <div>
    <PageHeader title={me.isSuper ? "All Orders" : me.isAdmin ? "Team Orders" : "My Orders"} description="Update fulfilment and payment status, preserve every status change, and attach delivery proof." actions={<ExportMenu name="reportly-orders" disabled={!rows.length} rows={() => rows.map((o) => ({ ID: o.id, Date: o.order_date, Member: people.data?.map.get(o.user_id)?.legal_name, Client: o.client_name, Service: o.service, Amount: o.amount, Currency: o.currency, Status: o.status, Payment: o.payment_status }))} />} />
    <div className="mb-4 flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search client, service or order ID" value={search.q ?? ""} onChange={(e) => navigate({ search: (p) => ({ ...p, q: e.target.value || undefined }) })} /></div><Select value={search.status ?? "all"} onValueChange={(v) => navigate({ search: (p) => ({ ...p, status: v === "all" ? undefined : v }) })}><SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{ORDER_STATUSES.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent></Select></div>
    <div className="overflow-x-auto rounded-lg border bg-card">{rows.length ? <><Table className="hidden min-w-[760px] md:table"><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Member</TableHead><TableHead>Client / service</TableHead><TableHead>Value</TableHead><TableHead>Fulfilment</TableHead><TableHead>Payment</TableHead><TableHead /></TableRow></TableHeader><TableBody>{rows.map((o) => { const p = people.data?.map.get(o.user_id); return <TableRow key={o.id}><TableCell><p className="font-medium">{fmtDate(o.order_date)}</p><p className="max-w-28 truncate font-mono text-[10px] text-muted-foreground">{o.id}</p></TableCell><TableCell><PersonChip name={p?.nickname} src={p?.avatar_url} /></TableCell><TableCell><p className="font-medium">{o.client_name}</p><p className="text-xs text-muted-foreground">{o.service}</p></TableCell><TableCell className="font-semibold">{money(o.amount, o.currency)}</TableCell><TableCell><StatusBadge status={o.status} /></TableCell><TableCell><StatusBadge status={o.payment_status} /></TableCell><TableCell><Button size="sm" variant="outline" onClick={() => setSelected(o)}>Manage</Button></TableCell></TableRow>; })}</TableBody></Table><div className="space-y-3 p-3 md:hidden">{rows.map((o) => { const p = people.data?.map.get(o.user_id); return <article key={o.id} className="min-w-0 rounded-xl border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold break-words">{o.client_name}</p><p className="text-sm text-muted-foreground break-words">{o.service}</p><p className="mt-1 text-xs text-muted-foreground">{fmtDate(o.order_date)}</p></div><p className="shrink-0 font-semibold">{money(o.amount,o.currency)}</p></div><div className="mt-3 flex flex-wrap items-center gap-2"><PersonChip name={p?.nickname} src={p?.avatar_url}/><StatusBadge status={o.status}/><StatusBadge status={o.payment_status}/></div><Button className="mt-3 w-full" size="sm" variant="outline" onClick={() => setSelected(o)}>Manage order</Button></article>;})}</div></> : <EmptyState title="No orders match" description="Orders added to a daily report will appear here." />}</div>
    {selected && <OrderDialog order={selected} onClose={() => setSelected(null)} />}
  </div>;
}

function OrderDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const [status, setStatus] = useState(order.status);
  const [payment, setPayment] = useState(order.payment_status);
  const [file, setFile] = useState<File | null>(null);
  const [deliveryDate, setDeliveryDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [remark, setRemark] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["order-detail", order.id], queryFn: async () => { const [history, evidence] = await Promise.all([supabase.from("order_status_history").select("*").eq("order_id", order.id).order("created_at", { ascending: false }), supabase.from("delivery_evidence").select("*").eq("order_id", order.id).eq("evidence_kind", "delivery").order("created_at", { ascending: false })]); return { history: history.data ?? [], evidence: evidence.data ?? [] }; } });

  async function saveStatus() {
    setBusy(true);
    const { error } = await supabase.from("orders").update({ status, payment_status: payment, completed_at: status === "completed" ? new Date().toISOString() : null }).eq("id", order.id);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Order updated and status history saved"); qc.invalidateQueries(); onClose();
  }
  async function addProof() {
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadEvidence(me.id, `delivery/${order.id}`, file);
      const { error } = await supabase.from("delivery_evidence").insert({ order_id: order.id, user_id: order.user_id, uploaded_by: me.id, file_path: path, file_name: file.name, mime_type: file.type, delivery_date: deliveryDate, description: description || null, client_remark: remark || null, notes: notes || null });
      if (error) throw error;
      toast.success("Delivery proof uploaded"); setFile(null); setDescription(""); setRemark(""); setNotes(""); qc.invalidateQueries({ queryKey: ["order-detail", order.id] });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent className="max-h-[85dvh] max-w-3xl overflow-y-auto sm:max-h-[90vh]"><DialogHeader><DialogTitle>{order.client_name} · {order.service}</DialogTitle><DialogDescription>{money(order.amount, order.currency)} · ordered {fmtDate(order.order_date)}</DialogDescription></DialogHeader>
    <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Fulfilment status</Label><Select value={status} onValueChange={(v) => setStatus(v as Order["status"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Payment status</Label><Select value={payment} onValueChange={(v) => setPayment(v as Order["payment_status"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PAYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent></Select></div></div><Button disabled={busy || (status === order.status && payment === order.payment_status)} onClick={saveStatus}>Save status changes</Button>
    <Section title="Proof of order received"><OrderReceiptProof orderId={order.id} userId={order.user_id} /></Section>
    <Section title="Proof of delivery"><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Delivery date</Label><Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} /></div><div className="space-y-1.5"><Label>Proof file (required)</Label><Input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div><div className="space-y-1.5"><Label>Delivery description</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div><div className="space-y-1.5"><Label>Client remark</Label><Input value={remark} onChange={(e) => setRemark(e.target.value)} /></div></div><Textarea className="mt-3" placeholder="Additional notes" value={notes} onChange={(e) => setNotes(e.target.value)} /><Button className="mt-3" variant="outline" disabled={!file || busy} onClick={addProof}><Upload /> Upload proof</Button>
      <div className="mt-4 space-y-2">{q.data?.evidence.map((e) => <div key={e.id} className="flex items-center gap-2 rounded-md border p-2 text-sm"><Paperclip className="size-4" /><button className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}>{e.file_name}</button><span className="text-xs text-muted-foreground">{fmtDate(e.delivery_date)}</span></div>)}</div>
    </Section>
    <Section title="Permanent status history">{q.data?.history.length ? <div className="space-y-2">{q.data.history.map((h) => <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-sm last:border-0"><span>{h.previous_status ? `${label(h.previous_status)} → ` : ""}<b>{label(h.new_status)}</b></span><span className="text-xs text-muted-foreground">{h.changed_by_name} · {fmtDate(h.created_at)}</span></div>)}</div> : <EmptyState title="No status changes yet" />}</Section>
    <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
}
