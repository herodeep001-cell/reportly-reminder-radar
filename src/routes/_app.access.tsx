import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ACCESS_SCOPES } from "@/lib/report-options";
import { errMsg, fmtDateTime, label } from "@/lib/format";

export const Route = createFileRoute("/_app/access")({
  head: () => ({ meta: [{ title: "Reporting Access — Reportly" }, { name: "description", content: "Verify Sponsor and Team Leader relationships and approve precise reporting permissions." }, { property: "og:title", content: "Reporting Access — Reportly" }, { property: "og:description", content: "Relationship verification and reporting permissions." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AccessPage,
});

function AccessPage() {
  useRequiredMe();
  const people = usePeople();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ member: "", grantee: "", scopes: [] as string[], note: "" });
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["access-centre"], queryFn: async () => { const [rels, access] = await Promise.all([supabase.from("member_relationships").select("*").order("created_at", { ascending: false }), supabase.from("reporting_access_permissions").select("*").order("approved_at", { ascending: false })]); if (rels.error) throw rels.error; if (access.error) throw access.error; return { rels: rels.data ?? [], access: access.data ?? [] }; } });
  async function verify(id: string, status: "verified" | "rejected" | "needs_correction") { setBusy(true); const { error } = await supabase.from("member_relationships").update({ status, review_note: form.note || null }).eq("id", id); setBusy(false); if (error) toast.error(errMsg(error)); else { toast.success(`Relationship ${label(status).toLowerCase()}`); qc.invalidateQueries({ queryKey: ["access-centre"] }); } }
  async function grant() { if (!form.member || !form.grantee || !form.scopes.length) return; setBusy(true); const { error } = await supabase.rpc("grant_reporting_access", { _member: form.member, _grantee: form.grantee, _scopes: form.scopes, ...(form.note ? { _note: form.note } : {}) }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Reporting access approved"); setOpen(false); qc.invalidateQueries({ queryKey: ["access-centre"] }); }
  async function revoke(id: string) { const { error } = await supabase.rpc("revoke_reporting_access", { _id: id }); if (error) toast.error(errMsg(error)); else { toast.success("Access revoked; approval history preserved"); qc.invalidateQueries({ queryKey: ["access-centre"] }); } }
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const person = (id: string) => people.data?.map.get(id);
  return <div className="space-y-5"><PageHeader title="Reporting Access" description="Relationship verification and reporting permission are separate approvals. Grant only the exact records each Sponsor or Team Leader may see." actions={<Button onClick={() => { setForm({ member: people.data?.list[0]?.id ?? "", grantee: "", scopes: [], note: "" }); setOpen(true); }}><ShieldCheck /> Grant access</Button>} />
    <Section title="Sponsor & Team Leader verification">{q.data?.rels.length ? q.data.rels.map((r) => <div key={r.id} className="mb-3 rounded-lg border p-4"><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs uppercase text-muted-foreground">Member</p><PersonChip name={person(r.member_id)?.legal_name} sub={person(r.member_id)?.nickname} src={person(r.member_id)?.avatar_url} /></div><div><p className="text-xs uppercase text-muted-foreground">{label(r.relation)}</p><PersonChip name={person(r.matched_user_id ?? "")?.legal_name ?? r.entered_name} sub={r.matched_user_id ? "Matched Reportly account" : "No account match"} src={person(r.matched_user_id ?? "")?.avatar_url} /></div></div><div className="mt-3 flex flex-wrap items-center gap-2"><StatusBadge status={r.status} /><span className="text-xs text-muted-foreground">{fmtDateTime(r.created_at)}</span></div><Textarea className="mt-3" placeholder="Review note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" disabled={busy} onClick={() => verify(r.id, "verified")}>Verify</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => verify(r.id, "needs_correction")}>Needs correction</Button><Button size="sm" variant="destructive" disabled={busy} onClick={() => verify(r.id, "rejected")}>Reject</Button></div></div>) : <EmptyState title="No relationships to verify" />}</Section>
    <Section title="Reporting permission history">{q.data?.access.length ? q.data.access.map((a) => <div key={a.id} className="mb-3 rounded-lg border p-4"><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs uppercase text-muted-foreground">Can view member</p><PersonChip name={person(a.member_id)?.legal_name} src={person(a.member_id)?.avatar_url} /></div><div><p className="text-xs uppercase text-muted-foreground">Access granted to</p><PersonChip name={person(a.grantee_id)?.legal_name} src={person(a.grantee_id)?.avatar_url} /></div></div><div className="mt-3 flex flex-wrap gap-1">{a.scopes.map((s) => <StatusBadge key={s} status={s} />)}</div><p className="mt-2 text-xs text-muted-foreground">{a.active ? `Active · approved ${fmtDateTime(a.approved_at)}` : `Revoked ${fmtDateTime(a.revoked_at)}`}{a.note ? ` · ${a.note}` : ""}</p>{a.active && <Button className="mt-2" size="sm" variant="destructive" onClick={() => revoke(a.id)}>Revoke access</Button>}</div>) : <EmptyState title="No reporting permissions granted" />}</Section>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Grant reporting access</DialogTitle><DialogDescription>This does not verify a relationship or create a team membership.</DialogDescription></DialogHeader><div className="space-y-1.5"><Label>Member whose records will be visible</Label><Select value={form.member} onValueChange={(v) => setForm({ ...form, member: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{people.data?.list.map((p) => <SelectItem key={p.id} value={p.id}>{p.legal_name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Person receiving access</Label><Select value={form.grantee} onValueChange={(v) => setForm({ ...form, grantee: v })}><SelectTrigger><SelectValue placeholder="Choose person" /></SelectTrigger><SelectContent>{people.data?.list.filter((p) => p.id !== form.member).map((p) => <SelectItem key={p.id} value={p.id}>{p.legal_name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Permitted scopes</Label>{ACCESS_SCOPES.map((s) => <label key={s.key} className="flex items-center gap-2 text-sm"><Checkbox checked={form.scopes.includes(s.key)} onCheckedChange={(v) => setForm({ ...form, scopes: v ? [...form.scopes, s.key] : form.scopes.filter((x) => x !== s.key) })} />{s.label}</label>)}</div><div className="space-y-1.5"><Label>Approval note</Label><Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!form.member || !form.grantee || !form.scopes.length || busy} onClick={grant}><KeyRound /> Approve access</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
