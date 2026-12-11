import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Paperclip } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePeople, useRequiredMe } from "@/hooks/use-me";
import { EmptyState, ErrorBox, Loading, PageHeader, PersonChip, Section, StatusBadge } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errMsg, fmtDateTime } from "@/lib/format";
import { openEvidence } from "@/lib/storage";

export const Route = createFileRoute("/_app/evidence")({
  validateSearch: z.object({ status: z.string().optional() }),
  head: () => ({ meta: [{ title: "Scouting Evidence — Reportly" }, { name: "description", content: "Review authentic scouting screenshots and preserve evidence review decisions." }, { property: "og:title", content: "Scouting Evidence — Reportly" }, { property: "og:description", content: "Scouting evidence review and history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: EvidencePage,
});

function EvidencePage() {
  const me = useRequiredMe();
  const people = usePeople();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const q = useQuery({ queryKey: ["all-scouting-evidence"], queryFn: async () => { const { data, error } = await supabase.from("scouting_evidence").select("*").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  async function review(id: string, status: string) { const { error } = await supabase.from("scouting_evidence").update({ review_status: status, review_note: notes[id] || null, reviewed_by: me.id, reviewed_at: new Date().toISOString() }).eq("id", id); if (error) toast.error(errMsg(error)); else { toast.success(`Evidence ${status}`); qc.invalidateQueries({ queryKey: ["all-scouting-evidence"] }); } }
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const rows = (q.data ?? []).filter((e) => search.status === "unreviewed" ? e.review_status === "unreviewed" : search.status === "reviewed" ? e.review_status !== "unreviewed" : true);
  return <div className="space-y-5"><PageHeader title="Scouting Evidence" description="Open private proof files, review authenticity and preserve every review note and decision." />
    <Tabs value={search.status ?? "all"} onValueChange={(v) => navigate({ search: { status: v === "all" ? undefined : v } })}><TabsList className="max-w-full flex-wrap"><TabsTrigger value="all">All evidence</TabsTrigger><TabsTrigger value="unreviewed">Awaiting review</TabsTrigger><TabsTrigger value="reviewed">Reviewed</TabsTrigger></TabsList></Tabs>
    {rows.length ? rows.map((e) => { const p = people.data?.map.get(e.user_id); return <Section key={e.id} title={e.file_name ?? "Scouting proof"} actions={<StatusBadge status={e.review_status} />}><div className="flex flex-wrap items-center justify-between gap-3"><PersonChip name={p?.legal_name} sub={`${p?.nickname} · ${fmtDateTime(e.created_at)}`} src={p?.avatar_url} /><Button variant="outline" size="sm" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}><Paperclip /> Open private file</Button></div><p className="mt-3 text-xs text-muted-foreground">Authenticity confirmed by member: {e.authenticity_confirmed ? "Yes" : "No"}</p>{e.review_note && <p className="mt-2 rounded bg-muted p-2 text-sm">Review note: {e.review_note}</p>}<Textarea className="mt-3" placeholder="Review note" value={notes[e.id] ?? ""} onChange={(x) => setNotes({ ...notes, [e.id]: x.target.value })} /><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => review(e.id, "approved")}>Approve</Button><Button size="sm" variant="destructive" onClick={() => review(e.id, "suspicious")}>Flag as suspicious</Button><Button asChild size="sm" variant="outline"><Link to="/reports/$id" params={{ id: e.report_id }}>Open report</Link></Button></div></Section>; }) : <EmptyState title="No evidence in this view" />}
  </div>;
}
