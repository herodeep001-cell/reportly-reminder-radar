import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ReportThread } from "@/components/app/report-thread";
import { OrderReceiptProof } from "@/components/app/order-receipt-proof";
import { ArrowLeft, Flag, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { useSupervisedIds } from "@/hooks/use-data";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDateTime } from "@/lib/format";
import { openEvidence } from "@/lib/storage";

export const Route = createFileRoute("/_app/reports/$id")({
  head: () => ({ meta: [{ title: "Report Details — Reportly" }, { name: "description", content: "Daily report details, evidence, corrections and permanent version history." }, { property: "og:title", content: "Report Details — Reportly" }, { property: "og:description", content: "Daily report evidence and permanent version history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ReportDetail,
});

function ReportDetail() {
  const { id } = Route.useParams();
  const me = useRequiredMe();
  const people = usePeople();
  const supervised = useSupervisedIds(me);
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["report-detail", id, me.id, me.role, supervised.data],
    enabled: me.isSuper || supervised.data !== undefined,
    queryFn: async () => {
      const { data: report, error } = await supabase.from("daily_reports").select("*").eq("id", id).single();
      if (error) throw error;
      // Front-end defense in depth; database RLS must enforce the same boundary.
      if (!me.isSuper && report.user_id !== me.id && !(me.isAdmin && supervised.data?.includes(report.user_id))) {
        throw new Error("You are not authorised to view this report.");
      }
      const [evidence, versions, changes, orders, corrections] = await Promise.all([
        supabase.from("scouting_evidence").select("*").eq("report_id", id).order("created_at"),
        supabase.from("report_versions").select("*").eq("report_id", id).order("version", { ascending: false }),
        supabase.from("report_change_logs").select("*").eq("report_id", id).order("created_at", { ascending: false }),
        supabase.from("orders").select("*").eq("report_id", id).order("created_at"),
        supabase.from("report_correction_requests").select("*").eq("report_id", id).order("created_at", { ascending: false }),
      ]);
      return { report, evidence: evidence.data ?? [], versions: versions.data ?? [], changes: changes.data ?? [], orders: orders.data ?? [], corrections: corrections.data ?? [] };
    },
  });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!q.data) return <EmptyState title="Report not found" />;
  const { report: r, evidence, versions, changes, orders, corrections } = q.data;
  const p = people.data?.map.get(r.user_id);
  const manager = me.isSuper || (me.isAdmin && r.user_id !== me.id);

  async function requestCorrection() {
    if (!message.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("report_correction_requests").insert({ report_id: id, user_id: r.user_id, message: message.trim(), requester_name: me.profile.legal_name });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Correction request sent"); setMessage(""); qc.invalidateQueries({ queryKey: ["report-detail", id] });
  }
  async function reviewEvidence(evidenceId: string, status: string) {
    setBusy(true);
    const { error } = await supabase.from("scouting_evidence").update({ review_status: status, review_note: reviewNote || null, reviewed_by: me.id, reviewed_at: new Date().toISOString() }).eq("id", evidenceId);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`Evidence ${status}`); qc.invalidateQueries({ queryKey: ["report-detail", id] });
  }
  async function flagReport() {
    if (!reviewNote.trim()) { toast.error("Add a review note first"); return; }
    setBusy(true);
    const { error } = await supabase.from("daily_reports").update({ status: "flagged", flag_reason: reviewNote.trim(), last_edit_reason: "Manager review flag" }).eq("id", id);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Report flagged for correction"); qc.invalidateQueries({ queryKey: ["report-detail", id] });
  }

  return <div className="space-y-5">
    <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/reports"><ArrowLeft /> Back to reports</Link></Button>
    <PageHeader title={`Daily report · ${r.report_date}`} description={`Version ${r.version} · submitted ${fmtDateTime(r.submitted_at)}${r.updated_at !== r.submitted_at ? ` · last edited ${fmtDateTime(r.updated_at)}` : ""}`} actions={<><StatusBadge status={r.status} />{r.is_late && <StatusBadge status="late" />}</>} />
    <Section title="Member and submission"><div className="flex flex-wrap items-center justify-between gap-4"><PersonChip name={p?.legal_name} sub={p ? `${p.nickname} · ${p.email}` : r.user_id} src={p?.avatar_url} /><p className="text-sm text-muted-foreground">Authenticity confirmed: <b className="text-foreground">{r.authenticity_confirmed ? "Yes" : "No"}</b></p></div>{r.last_edit_reason && <p className="mt-3 rounded-md bg-muted p-3 text-sm"><b>Latest edit reason:</b> {r.last_edit_reason}</p>}{r.flag_reason && <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"><b>Review flag:</b> {r.flag_reason}</p>}</Section>
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Scouting report"><dl className="text-center"><div className="rounded-lg bg-muted/60 p-3"><dt className="text-xs text-muted-foreground">Scouted</dt><dd className="mt-1 text-2xl font-bold">{r.prospects_scouted}</dd></div></dl><p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{r.scouting_notes || "No additional scouting notes."}</p></Section>
      <Section title="Prospecting report"><dl className="grid grid-cols-2 gap-2 text-center">{[["Contacted", r.prospects_contacted], ["Replies", r.replies_received]].map(([l, v]) => <div key={l} className="rounded-lg bg-muted/60 p-3"><dt className="text-xs text-muted-foreground">{l}</dt><dd className="mt-1 text-2xl font-bold">{v}</dd></div>)}</dl></Section>
    </div>
    <Section title="Office attendance"><p className="text-lg font-semibold">{r.attended_office ? "Attended the office" : "Did not attend"}</p>{r.absence_reason && <p className="mt-2 text-sm text-muted-foreground"><b>Reason:</b> {r.absence_reason}</p>}<p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground"><b className="text-foreground">General notes:</b><br />{r.general_notes || "None"}</p></Section>
    <Section title={`Orders in this report · ${orders.length}`}>{orders.length ? <div className="space-y-2">{orders.map((o) => <Link to="/orders" key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm hover:bg-muted/50"><span><b>{o.client_name}</b> · {o.service}</span><span className="flex items-center gap-2"><StatusBadge status={o.status} /><b>{o.amount.toFixed(2)} {o.currency}</b></span></Link>)}</div> : <EmptyState title="No orders attached" />}</Section>
    {orders.length > 0 && <Section title="Proof of orders received"><div className="space-y-4">{orders.map((o) => <div key={o.id}><p className="mb-2 text-sm font-medium">{o.client_name} · {o.service}</p><OrderReceiptProof orderId={o.id} userId={o.user_id} readOnly /></div>)}</div></Section>}
    <Section title={`Scouting evidence · ${evidence.length}`}>
      {manager && <div className="mb-3"><Textarea placeholder="Review note (also used when flagging this report)" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} /></div>}
      {evidence.length ? <div className="space-y-2">{evidence.map((e) => <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3"><Button variant="ghost" size="sm" className="min-w-0 flex-1 justify-start" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}><Paperclip className="size-4" /><span className="truncate">{e.file_name}</span></Button><StatusBadge status={e.review_status} />{manager && <><Button size="sm" variant="outline" disabled={busy} onClick={() => reviewEvidence(e.id, "approved")}>Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => reviewEvidence(e.id, "suspicious")}>Flag</Button></>}</div>)}</div> : <EmptyState title="No evidence attached" />}
      {manager && <Button variant="outline" size="sm" className="mt-3" disabled={busy} onClick={flagReport}><Flag /> Flag report for correction</Button>}
    </Section>
    {!manager && <Section title="Request a correction"><p className="mb-3 text-sm text-muted-foreground">Explain what needs to change. Your request and the original report are preserved.</p><Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What should be corrected, and why?" /><Button className="mt-3 min-h-11 w-full sm:w-auto" disabled={!message.trim() || busy} onClick={requestCorrection}>Send correction request</Button></Section>}
    {corrections.length > 0 && <Section title="Correction requests"><div className="space-y-3">{corrections.map((c) => <div key={c.id} className="rounded-md border p-3"><div className="flex justify-between gap-2"><p className="text-sm font-medium">{c.requester_name}</p><StatusBadge status={c.status} /></div><p className="mt-1 text-sm">{c.message}</p><p className="mt-1 text-xs text-muted-foreground">{fmtDateTime(c.created_at)}</p></div>)}</div></Section>}
    <Section title={`Report history · ${versions.length} versions`}><ReportThread submittedAt={r.submitted_at} changes={changes} /></Section>
  </div>;
}
