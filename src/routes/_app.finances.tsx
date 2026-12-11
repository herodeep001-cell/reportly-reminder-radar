import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Paperclip, Plus, ReceiptText, Wallet } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { usePeople, useRequiredMe, useSettings } from "@/hooks/use-me";
import { useBalances, useOrders, useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, ExportMenu, Loading, PageHeader, PersonChip, Section, StatCard, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PAYMENT_METHODS } from "@/lib/report-options";
import { daysAgoISO, errMsg, fmtDate, fmtDateTime, label, money, todayISO } from "@/lib/format";
import { orderValue, type TxnStatus, type TxnType } from "@/lib/finance";
import { openEvidence, uploadEvidence } from "@/lib/storage";

export const Route = createFileRoute("/_app/finances")({
  validateSearch: z.object({ member: z.string().optional(), type: z.string().optional(), status: z.string().optional(), from: z.string().optional(), to: z.string().optional() }),
  head: () => ({ meta: [{ title: "Financial Balance — Reportly" }, { name: "description", content: "Track allocated, received, collected, spent and returned funds with an immutable approval ledger." }, { property: "og:title", content: "Financial Balance — Reportly" }, { property: "og:description", content: "Separate financial balances and permanent transaction history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: FinancesPage,
});
type Txn = Tables<"financial_transactions">;
const memberTypes: TxnType[] = ["received", "collection", "expense", "remittance"];
const allTypes: TxnType[] = ["allocation", ...memberTypes, "adjustment"];

function FinancesPage() {
  const me = useRequiredMe();
  const people = usePeople();
  const settings = useSettings();
  const supervised = useSupervisedIds(me);
  const ids = me.isSuper || me.isAdmin ? supervised.data : [me.id];
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const currency = settings.data?.reporting_currency ?? "GBP";
  const rates = (settings.data?.exchange_rates ?? {}) as Record<string, number>;
  const ownBalances = useBalances(me.id);
  const orders = useOrders({ userIds: [me.id], since: daysAgoISO(89) });
  const teamBalances = useQuery({ queryKey: ["member-balances"], enabled: me.isSuper || me.isAdmin, queryFn: async () => { const { data, error } = await supabase.rpc("member_balances"); if (error) throw error; return data ?? []; } });
  const txns = useQuery({ queryKey: ["transactions", ids], enabled: ids !== undefined, queryFn: async () => { let q = supabase.from("financial_transactions").select("*").order("txn_date", { ascending: false }).order("created_at", { ascending: false }).limit(5000); if (ids) q = q.in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]); const { data, error } = await q; if (error) throw error; return data ?? []; } });
  const [formOpen, setFormOpen] = useState(false);
  const [review, setReview] = useState<Txn | null>(null);
  const [form, setForm] = useState({ type: "received" as TxnType, member: me.id, amount: "", date: todayISO(), description: "", reference: "", method: "bank_transfer", remarks: "", chargeable: false });
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const manager = me.isSuper || me.isAdmin;
  const selectedMember = manager && search.member ? search.member : me.id;
  const selectedBalance = manager ? teamBalances.data?.find((b) => b.user_id === selectedMember) : ownBalances.data;
  const rows = useMemo(() => (txns.data ?? []).filter((t) => (!search.member || search.member === "all" || t.user_id === search.member) && (!search.type || search.type === "all" || t.type === search.type) && (!search.status || search.status === "all" || t.status === search.status) && (!search.from || t.txn_date >= search.from) && (!search.to || t.txn_date <= search.to)), [txns.data, search]);
  const update = (p: Partial<typeof search>) => navigate({ search: (prev) => ({ ...prev, ...p }) });
  const openForm = (type?: TxnType, member?: string) => { setForm({ type: type ?? (manager ? "allocation" : "received"), member: member ?? (manager ? ids?.[0] ?? me.id : me.id), amount: "", date: todayISO(), description: "", reference: "", method: "bank_transfer", remarks: "", chargeable: false }); setFile(null); setFormOpen(true); };

  async function submit() {
    if (!(Number(form.amount) > 0) || !form.description.trim()) return;
    setBusy(true);
    try {
      let evidencePath: string | null = null;
      if (file) evidencePath = await uploadEvidence(me.id, `finance/${form.member}`, file);
      const { error } = await supabase.from("financial_transactions").insert({ user_id: form.member, created_by: me.id, type: form.type, amount: Number(form.amount), currency, txn_date: form.date, description: form.description.trim(), reference: form.reference || null, payment_method: form.method as Txn["payment_method"], remarks: form.remarks || null, chargeable_to_collections: form.type === "expense" && form.chargeable, evidence_path: evidencePath, status: form.type === "allocation" || form.type === "adjustment" ? "approved" : "pending", reviewed_by: form.type === "allocation" || form.type === "adjustment" ? me.id : null, reviewed_at: form.type === "allocation" || form.type === "adjustment" ? new Date().toISOString() : null });
      if (error) throw error;
      toast.success(form.type === "allocation" ? "Funds allocated and ledger updated" : "Transaction submitted for approval"); setFormOpen(false); qc.invalidateQueries();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  async function reviewTxn(status: TxnStatus) {
    if (!review || (status !== "approved" && !reason.trim())) return;
    setBusy(true);
    const { error } = await supabase.from("financial_transactions").update({ status, review_reason: reason || null, reviewed_by: me.id, reviewed_at: new Date().toISOString() }).eq("id", review.id);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`Transaction ${status}`); setReview(null); setReason(""); qc.invalidateQueries();
  }

  if (ids === undefined || txns.isLoading || (manager && teamBalances.isLoading)) return <Loading />;
  if (txns.error) return <ErrorBox error={txns.error} />;
  const orderTotal = orderValue(orders.data ?? [], currency, rates);
  return <div className="space-y-5">
    <PageHeader title={me.isSuper ? "Organisation Finances" : me.isAdmin ? "Team Finances" : "My Financial Balance"} description="Order value, cash held and outstanding remittances are kept separate. Only approved transactions affect confirmed balances." actions={<Button className="min-h-11 w-full sm:w-auto" onClick={() => openForm()}><Plus /> {manager ? "Allocate funds" : "Add transaction"}</Button>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Available funds" value={money(selectedBalance?.available, currency)} icon={<Wallet />} hint="Received − approved expenses − confirmed returns" tone="success" />
      <StatCard label="Outstanding remittance" value={money(selectedBalance?.outstanding, currency)} icon={<ArrowUpRight />} hint="Collections − chargeable expenses − returns" tone="warning" />
      <StatCard label="Confirmed funds received" value={money(selectedBalance?.received, currency)} icon={<ArrowDownLeft />} hint={`${money(selectedBalance?.allocated, currency)} allocated`} />
      <StatCard label={manager ? "Pending transactions" : "Personal order value"} value={manager ? selectedBalance?.pending_count ?? 0 : money(orderTotal, currency)} icon={<ReceiptText />} hint={manager ? "Awaiting review" : "Recorded orders, not collected cash"} />
    </div>
    <Section title="Balance breakdown"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{[["Allocated", selectedBalance?.allocated], ["Received", selectedBalance?.received], ["Collected", selectedBalance?.collected], ["Expenses", selectedBalance?.expenses], ["Returned", selectedBalance?.remitted], ["Opening", selectedBalance?.opening]].map(([l, v]) => <div key={String(l)} className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 font-semibold">{money(Number(v ?? 0), currency)}</p></div>)}</div></Section>
    {manager && <Section title="Member balances"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(teamBalances.data ?? []).map((b) => <button key={b.user_id} onClick={() => update({ member: b.user_id })} className={`rounded-lg border p-3 text-left transition hover:border-success/50 ${search.member === b.user_id ? "border-success bg-success/5" : ""}`}><PersonChip name={b.nickname} sub={b.legal_name} src={b.avatar_url} /><div className="mt-3 flex justify-between text-xs"><span>Available <b>{money(b.available, currency)}</b></span><span>Outstanding <b>{money(b.outstanding, currency)}</b></span></div></button>)}</div></Section>}
    <div className="grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-2 lg:grid-cols-5">
      {manager && <Select value={search.member ?? "all"} onValueChange={(v) => update({ member: v === "all" ? undefined : v })}><SelectTrigger><SelectValue placeholder="All members" /></SelectTrigger><SelectContent><SelectItem value="all">All members</SelectItem>{(people.data?.list ?? []).filter((p) => ids?.includes(p.id)).map((p) => <SelectItem key={p.id} value={p.id}>{p.nickname}</SelectItem>)}</SelectContent></Select>}
      <Select value={search.type ?? "all"} onValueChange={(v) => update({ type: v === "all" ? undefined : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{allTypes.map((t) => <SelectItem key={t} value={t}>{label(t)}</SelectItem>)}</SelectContent></Select>
      <Select value={search.status ?? "all"} onValueChange={(v) => update({ status: v === "all" ? undefined : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{["pending", "approved", "rejected", "reversed"].map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent></Select>
      <Input type="date" aria-label="From date" value={search.from ?? ""} onChange={(e) => update({ from: e.target.value || undefined })} /><Input type="date" aria-label="To date" value={search.to ?? ""} onChange={(e) => update({ to: e.target.value || undefined })} />
    </div>
    <Section title={`Transaction ledger · ${rows.length}`} actions={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => openForm("received", selectedMember)}><Plus /> Add entry</Button><ExportMenu name="reportly-financial-ledger" disabled={!rows.length} rows={() => rows.map((t) => ({ ID: t.id, Date: t.txn_date, Member: people.data?.map.get(t.user_id)?.legal_name, Category: t.type, Amount: t.amount, Currency: t.currency, Status: t.status, Description: t.description, Reference: t.reference, Reviewer: t.reviewed_by, ReviewReason: t.review_reason, Created: t.created_at }))} /></div>}>
      {rows.length ? <><div className="overflow-x-auto"><Table className="hidden min-w-[760px] md:table"><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Member</TableHead><TableHead>Category / description</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead>Proof</TableHead><TableHead /></TableRow></TableHeader><TableBody>{rows.map((t) => { const p = people.data?.map.get(t.user_id); return <TableRow key={t.id}><TableCell>{fmtDate(t.txn_date)}</TableCell><TableCell><PersonChip name={p?.nickname} src={p?.avatar_url} /></TableCell><TableCell><p className="font-medium">{label(t.type)}</p><p className="max-w-52 truncate text-xs text-muted-foreground">{t.description}</p></TableCell><TableCell className="font-semibold">{money(t.amount, t.currency)}</TableCell><TableCell><StatusBadge status={t.status} /></TableCell><TableCell>{t.evidence_path ? <Button variant="ghost" size="icon" onClick={() => openEvidence(t.evidence_path!).catch((e) => toast.error(errMsg(e)))} aria-label="Open receipt"><Paperclip /></Button> : "—"}</TableCell><TableCell>{manager ? <Button size="sm" variant="outline" onClick={() => { setReview(t); setReason(""); }}>Review</Button> : t.review_reason ? <span className="text-xs text-muted-foreground">{t.review_reason}</span> : null}</TableCell></TableRow>; })}</TableBody></Table></div><div className="space-y-3 md:hidden">{rows.map((t) => { const p = people.data?.map.get(t.user_id); return <article key={t.id} className="rounded-xl border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{label(t.type)}</p><p className="break-words text-sm text-muted-foreground">{t.description}</p><p className="mt-1 text-xs text-muted-foreground">{fmtDate(t.txn_date)}</p></div><p className="shrink-0 font-semibold">{money(t.amount,t.currency)}</p></div><div className="mt-3 flex flex-wrap items-center gap-2"><PersonChip name={p?.nickname} src={p?.avatar_url}/><StatusBadge status={t.status}/>{t.evidence_path && <Button variant="ghost" size="icon" onClick={() => openEvidence(t.evidence_path!).catch((e) => toast.error(errMsg(e)))} aria-label="Open receipt"><Paperclip/></Button>}</div>{manager ? <Button className="mt-3 w-full" size="sm" variant="outline" onClick={() => {setReview(t);setReason("");}}>Review transaction</Button> : t.review_reason && <p className="mt-2 text-xs text-muted-foreground">{t.review_reason}</p>}</article>;})}</div></> : <EmptyState title="No transactions match" description="Submit received money, collections, expenses or remittances to build the ledger." />}
    </Section>
    <Dialog open={formOpen} onOpenChange={setFormOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>New financial entry</DialogTitle><DialogDescription>Member submissions stay pending until an authorised manager approves them.</DialogDescription></DialogHeader><div className="grid gap-3 sm:grid-cols-2">
      {manager && <div className="space-y-1.5"><Label>Member</Label><Select value={form.member} onValueChange={(v) => setForm({ ...form, member: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(people.data?.list ?? []).filter((p) => ids?.includes(p.id) || p.id === me.id).map((p) => <SelectItem key={p.id} value={p.id}>{p.legal_name}</SelectItem>)}</SelectContent></Select></div>}
      <div className="space-y-1.5"><Label>Category</Label><Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as TxnType })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(manager ? allTypes.filter((t) => me.isSuper || t !== "adjustment") : memberTypes).map((t) => <SelectItem key={t} value={t}>{label(t)}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1.5"><Label>Amount ({currency})</Label><Input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div><div className="space-y-1.5"><Label>Transaction date</Label><Input type="date" max={todayISO()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
      <div className="space-y-1.5 sm:col-span-2"><Label>Description (required)</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={form.type === "expense" ? "What was the money spent on?" : "Transaction description"} /></div>
      <div className="space-y-1.5"><Label>Client or transaction reference</Label><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></div><div className="space-y-1.5"><Label>Payment method</Label><Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{label(m)}</SelectItem>)}</SelectContent></Select></div>
      {form.type === "expense" && <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={form.chargeable} onCheckedChange={(v) => setForm({ ...form, chargeable: v === true })} />Charge this expense to client collections</label>}
      <div className="space-y-1.5 sm:col-span-2"><Label>Receipt or screenshot evidence</Label><Input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div><div className="space-y-1.5 sm:col-span-2"><Label>Additional remarks</Label><Textarea value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></div>
    </div><DialogFooter><Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button disabled={busy || !(Number(form.amount) > 0) || !form.description.trim()} onClick={submit}>{busy ? "Submitting…" : "Submit entry"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={!!review} onOpenChange={(v) => !v && setReview(null)}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-h-[90vh]"><DialogHeader><DialogTitle>Review transaction</DialogTitle><DialogDescription>{review && `${label(review.type)} · ${money(review.amount, review.currency)} · ${review.description}`}</DialogDescription></DialogHeader><div className="space-y-1.5"><Label>Review reason (required to reject or reverse)</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></div>{review?.review_reason && <p className="rounded bg-muted p-3 text-sm">Previous note: {review.review_reason}</p>}<DialogFooter>{review?.status === "pending" && <><Button variant="destructive" disabled={!reason.trim() || busy} onClick={() => reviewTxn("rejected")}>Reject</Button><Button disabled={busy} onClick={() => reviewTxn("approved")}>Approve</Button></>}{review?.status === "approved" && me.isSuper && <Button variant="destructive" disabled={!reason.trim() || busy} onClick={() => reviewTxn("reversed")}>Reverse with reason</Button>}</DialogFooter></DialogContent></Dialog>
  </div>;
}
