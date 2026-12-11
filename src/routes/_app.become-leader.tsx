import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Crown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRequiredMe } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDateTime } from "@/lib/format";

export const Route = createFileRoute("/_app/become-leader")({
  head: () => ({ meta: [{ title: "Become a Team Leader — Reportly" }, { name: "description", content: "Apply for a Team Leader role and track the Super Admin review." }, { property: "og:title", content: "Become a Team Leader — Reportly" }, { property: "og:description", content: "Apply for a Team Leader role." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: BecomeLeader,
});

function BecomeLeader() {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const [form, setForm] = useState({ reason: "", experience: "", message: "" });
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["leader-applications", me.id], queryFn: async () => { const { data, error } = await supabase.from("team_leader_applications").select("*").eq("user_id", me.id).order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  async function submit() { if (!form.reason.trim()) return; setBusy(true); const { error } = await supabase.from("team_leader_applications").insert({ user_id: me.id, reason: form.reason.trim(), experience: form.experience || null, message: form.message || null }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Application sent to the Super Admin"); setForm({ reason: "", experience: "", message: "" }); qc.invalidateQueries({ queryKey: ["leader-applications"] }); }
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const pending = q.data?.some((a) => a.status === "pending");
  return <div className="mx-auto max-w-3xl space-y-5"><PageHeader title="Become a Team Leader" description="Tell the Super Admin why you are ready to lead. Your account remains a Member until the application is approved." />
    <Section title="Your application"><div className="mb-4 flex gap-3 rounded-lg bg-muted p-4"><Crown className="size-6 shrink-0 text-warning-foreground" /><p className="text-sm text-muted-foreground">Approval creates the Team Leader role. It does not automatically assign members; team membership requests are reviewed separately.</p></div><div className="space-y-3"><div className="space-y-1.5"><Label>Why do you want to become a Team Leader? (required)</Label><Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div><div className="space-y-1.5"><Label>Relevant leadership experience</Label><Input value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} /></div><div className="space-y-1.5"><Label>Additional message</Label><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div><Button className="min-h-11 w-full sm:w-auto" disabled={!form.reason.trim() || busy || pending} onClick={submit}>{pending ? "Application awaiting review" : busy ? "Submitting…" : "Submit application"}</Button></div></Section>
    <Section title="Application history">{q.data?.length ? q.data.map((a) => <div key={a.id} className="mb-3 rounded-lg border p-4"><div className="flex justify-between gap-2"><p className="font-medium">Application · {fmtDateTime(a.created_at)}</p><StatusBadge status={a.status} /></div><p className="mt-2 text-sm">{a.reason}</p>{a.experience && <p className="mt-1 text-sm text-muted-foreground">{a.experience}</p>}{a.review_note && <p className="mt-2 rounded bg-muted p-2 text-sm"><b>Review note:</b> {a.review_note}</p>}</div>) : <EmptyState title="No applications yet" />}</Section>
  </div>;
}
