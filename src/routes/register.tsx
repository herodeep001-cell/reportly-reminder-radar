import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthShell } from "@/components/app/auth-shell";
import { PersonPicker, type PickedPerson } from "@/components/app/person-picker";
import { PersonAvatar } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errMsg } from "@/lib/format";
import { imageToAvatarDataUrl } from "@/lib/storage";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Create account — Reportly" }, { name: "description", content: "Create a Reportly member account and identify your Sponsor and Team Leader." }, { property: "og:title", content: "Create account — Reportly" }, { property: "og:description", content: "Create your Reportly member account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Register,
});

function Register() {
  const [f, setF] = useState({ legal_name: "", nickname: "", email: "", password: "", confirm: "" });
  const [sponsor, setSponsor] = useState<PickedPerson>({ name: "", userId: null });
  const [leader, setLeader] = useState<PickedPerson>({ name: "", userId: null });
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.legal_name.trim().split(/\s+/).length < 2) { toast.error("Enter your full legal name (first and last name)"); return; }
    if (f.password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (f.password !== f.confirm) { toast.error("Passwords do not match"); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: f.email.trim().toLowerCase(),
        password: f.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            legal_name: f.legal_name.trim(),
            nickname: f.nickname.trim(),
            sponsor_name: sponsor.name.trim(),
            sponsor_user_id: sponsor.userId,
            team_leader_name: leader.name.trim(),
            team_leader_user_id: leader.userId,
            pending_avatar: avatar,
          },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setDone(true);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <AuthShell title="Check your email" subtitle="One more step">
        <p className="text-sm">We sent a confirmation link to <b>{f.email}</b>. Open it to activate your account, then sign in.</p>
        <p className="mt-3 text-sm text-muted-foreground">Your Sponsor and Team Leader will be checked by the Super Admin before they're confirmed.</p>
        <Button asChild className="mt-6 w-full"><Link to="/login">Go to sign in</Link></Button>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="New accounts start as Ordinary Users." wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-4">
          <PersonAvatar name={f.legal_name || "?"} src={avatar} className="size-14" />
          <div>
            <Label htmlFor="av" className="cursor-pointer text-sm font-medium underline-offset-4 hover:underline">Add profile picture (optional)</Label>
            <input id="av" type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) try { setAvatar(await imageToAvatarDataUrl(file)); } catch (err) { toast.error(errMsg(err)); }
            }} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Legal full name</Label><Input required value={f.legal_name} onChange={set("legal_name")} placeholder="As on your ID" /></div>
          <div className="space-y-1.5"><Label>Nickname</Label><Input required value={f.nickname} onChange={set("nickname")} placeholder="Nickname" /></div>
        </div>
        <div className="space-y-1.5"><Label>Email (Gmail)</Label><Input type="email" required value={f.email} onChange={set("email")} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Password</Label><Input type="password" required value={f.password} onChange={set("password")} /></div>
          <div className="space-y-1.5"><Label>Confirm password</Label><Input type="password" required value={f.confirm} onChange={set("confirm")} /></div>
        </div>
        <div className="space-y-1.5"><Label>Sponsor's full name</Label><PersonPicker value={sponsor} onChange={setSponsor} placeholder="Who introduced you?" /></div>
        <div className="space-y-1.5"><Label>Team Leader's full name</Label><PersonPicker value={leader} onChange={setLeader} placeholder="Who leads your team?" /></div>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered? <Link to="/login" className="font-medium text-foreground hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
