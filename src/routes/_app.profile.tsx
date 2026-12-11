import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Camera, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRequiredMe } from "@/hooks/use-me";
import { PageHeader, PersonAvatar, Section, StatusBadge } from "@/components/app/common";
import { RelationshipCards } from "@/components/app/relationship-cards";
import { PersonPicker, type PickedPerson } from "@/components/app/person-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PERSONAL_STATUSES } from "@/lib/report-options";
import { errMsg, fmtDate, label } from "@/lib/format";
import { imageToAvatarDataUrl } from "@/lib/storage";

export const Route = createFileRoute("/_app/profile")({
  head: () => ({ meta: [{ title: "My Profile — Reportly" }, { name: "description", content: "Manage your Reportly profile, personal status, Sponsor and Team Leader details." }, { property: "og:title", content: "My Profile — Reportly" }, { property: "og:description", content: "Your Reportly profile and relationships." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const [form, setForm] = useState({ nickname: me.profile.nickname, phone: me.profile.phone ?? "", status: me.profile.personal_status, message: me.profile.status_message ?? "" });
  const [avatar, setAvatar] = useState(me.profile.avatar_url);
  const [sponsor, setSponsor] = useState<PickedPerson>({ name: "", userId: null });
  const [leader, setLeader] = useState<PickedPerson>({ name: "", userId: null });
  const [busy, setBusy] = useState(false);
  const relationships = useQuery({ queryKey: ["my-relationships", me.id], queryFn: async () => { const { data, error } = await supabase.from("member_relationships").select("id, relation").eq("member_id", me.id); if (error) throw error; return data ?? []; } });
  const hasSponsor = relationships.data?.some((r) => r.relation === "sponsor");
  const hasLeader = relationships.data?.some((r) => r.relation === "team_leader");
  async function addRelationships() {
    if ((!hasSponsor && !sponsor.name.trim()) || (!hasLeader && !leader.name.trim())) return;
    setBusy(true);
    const rows = [
      ...(!hasSponsor ? [{ member_id: me.id, relation: "sponsor" as const, entered_name: sponsor.name.trim(), matched_user_id: sponsor.userId }] : []),
      ...(!hasLeader ? [{ member_id: me.id, relation: "team_leader" as const, entered_name: leader.name.trim(), matched_user_id: leader.userId }] : []),
    ];
    const { error } = await supabase.from("member_relationships").insert(rows);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Sponsor and Team Leader submitted for verification");
    qc.invalidateQueries({ queryKey: ["my-relationships"] });
    qc.invalidateQueries({ queryKey: ["relationship-cards"] });
  }
  async function save() { if (!form.nickname.trim()) return; setBusy(true); const { error } = await supabase.from("profiles").update({ nickname: form.nickname.trim(), phone: form.phone || null, personal_status: form.status, status_message: form.message || null, avatar_url: avatar }).eq("id", me.id); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Profile updated"); qc.invalidateQueries({ queryKey: ["me"] }); }
  return <div className="mx-auto max-w-4xl space-y-5"><PageHeader title="My Profile" description="Your legal name and email identify your account. Nickname and personal status are visible to authorised colleagues." actions={<Button className="min-h-11 w-full sm:w-auto" onClick={save} disabled={busy || !form.nickname.trim()}><Save /> {busy ? "Saving…" : "Save changes"}</Button>} />
    <Section title="Account identity"><div className="flex flex-col gap-5 sm:flex-row"><div className="text-center"><PersonAvatar name={me.profile.legal_name} src={avatar} className="mx-auto size-24" /><Label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-success"><Camera className="size-4" /> Change picture<input type="file" accept="image/*" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) try { setAvatar(await imageToAvatarDataUrl(file)); } catch (x) { toast.error(errMsg(x)); } }} /></Label></div><div className="grid flex-1 gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Legal full name</Label><Input value={me.profile.legal_name} disabled /></div><div className="space-y-1.5"><Label>Email</Label><Input value={me.email} disabled /></div><div className="space-y-1.5"><Label>Nickname</Label><Input value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} /></div><div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div><div className="space-y-1.5"><Label>Personal status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as typeof form.status })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PERSONAL_STATUSES.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent></Select></div><div><Label>Account status</Label><div className="mt-2"><StatusBadge status={me.profile.account_status} /></div></div><div className="space-y-1.5 sm:col-span-2"><Label>Status message</Label><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="What are you working on?" /></div></div></div></Section>
    <RelationshipCards memberId={me.id} />
    {relationships.data && (!hasSponsor || !hasLeader) && <Section title="Identify your Sponsor and Team Leader" ><p className="mb-4 text-sm text-muted-foreground">This completes the registration step for accounts created with Google or Lovable. The Super Admin will verify both relationships.</p><div className="grid gap-4 sm:grid-cols-2">{!hasSponsor && <div><Label>Sponsor’s full name</Label><PersonPicker value={sponsor} onChange={setSponsor} placeholder="Who introduced you?" /></div>}{!hasLeader && <div><Label>Team Leader’s full name</Label><PersonPicker value={leader} onChange={setLeader} placeholder="Who leads your team?" /></div>}</div><Button className="mt-4" disabled={busy || (!hasSponsor && !sponsor.name.trim()) || (!hasLeader && !leader.name.trim())} onClick={addRelationships}>Submit for verification</Button></Section>}
    <Section title="Account details"><p className="text-sm text-muted-foreground">Account created {fmtDate(me.profile.created_at)}. Relationship changes require Super Admin verification; reporting access is approved separately.</p></Section>
  </div>;
}
