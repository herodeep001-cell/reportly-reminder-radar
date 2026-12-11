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
  head: () => ({ meta: [{ title: "Create account — Reportly" }, { name: "description", content: "Join Reportly and add your Sponsor and Team Leader." }, { property: "og:title", content: "Create account — Reportly" }, { property: "og:description", content: "Create your Reportly account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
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
    if (f.legal_name.trim().split(/\s+/).length < 2) { toast.error("Please enter your first and last name."); return; }
    if (f.password.length < 8) { toast.error("Use a password with at least 8 characters."); return; }
    if (f.password !== f.confirm) { toast.error("Those passwords don't match. Try again."); return; }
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
      <AuthShell title="Check your inbox" subtitle="Confirm your email to finish signing up.">
        <p className="text-sm">We sent a link to <b>{f.email}</b>. Open it to confirm your email, then sign in.</p>
        <p className="mt-3 text-sm text-muted-foreground">Your Sponsor and Team Leader details will be reviewed before approval.</p>
        <Button asChild className="mt-6 w-full"><Link to="/login">Sign in</Link></Button>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="Sign up to get started. Your account will be reviewed." wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-4">
          <PersonAvatar name={f.legal_name || "?"} src={avatar} className="size-14" />
          <div>
            <Label htmlFor="av" className="cursor-pointer text-sm font-medium underline-offset-4 hover:underline">Add a profile photo (optional)</Label>
            <input id="av" type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) try { setAvatar(await imageToAvatarDataUrl(file)); } catch (err) { toast.error(errMsg(err)); }
            }} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>First and last name</Label><Input required autoComplete="name" value={f.legal_name} onChange={set("legal_name")} placeholder="Enter your full name" /></div>
          <div className="space-y-1.5"><Label>Name you go by</Label><Input required value={f.nickname} onChange={set("nickname")} placeholder="Nickname" /></div>
        </div>
        <div className="space-y-1.5"><Label>Email address</Label><Input type="email" required autoComplete="email" placeholder="you@example.com" value={f.email} onChange={set("email")} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Password</Label><Input type="password" required autoComplete="new-password" value={f.password} onChange={set("password")} /><p className="text-xs text-muted-foreground">At least 8 characters.</p></div>
          <div className="space-y-1.5"><Label>Re-enter password</Label><Input type="password" required value={f.confirm} onChange={set("confirm")} /></div>
        </div>
        <div className="space-y-1.5"><Label>Who invited you?</Label><PersonPicker value={sponsor} onChange={setSponsor} placeholder="Search for the person who invited you" /></div>
        <div className="space-y-1.5"><Label>Your team leader</Label><PersonPicker value={leader} onChange={setLeader} placeholder="Search for your team leader" /></div>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <Link to="/login" className="font-medium text-foreground hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
