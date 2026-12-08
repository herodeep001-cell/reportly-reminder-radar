import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { AuthShell } from "@/components/app/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — Reportly" }, { name: "description", content: "Sign in to Reportly to submit daily reports and manage team performance." }, { property: "og:title", content: "Sign in — Reportly" }, { property: "og:description", content: "Sign in to your Reportly account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Login,
});

function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (!data.session || !data.user) {
        toast.error("Sign-in did not establish a session. Please try again.");
        return;
      }
      // Confirm the account has its application profile before entering protected routes.
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) {
        toast.error("Your credentials were accepted, but Reportly could not verify your profile. Please contact an administrator.");
        return;
      }
      if (!profile) {
        toast.error("Your login is valid, but your Reportly profile has not been provisioned. Ask an administrator to activate your account.");
        return;
      }
      nav({ to: "/dashboard" });
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  async function social(p: "google" | "lovable") {
    if (busy) return;
    setBusy(true);
    try {
      const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin });
      if (r.error) toast.error(errMsg(r.error));
      else if (!r.redirected) nav({ to: "/dashboard" });
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Welcome back. Sign in to submit today's report.">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="pw">Password</Label>
            <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">Forgot password?</Link>
          </div>
          <Input id="pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" disabled={busy} onClick={() => social("google")}>{busy ? "Connecting…" : "Continue with Google"}</Button>
        <Button variant="outline" disabled={busy} onClick={() => social("lovable")}>{busy ? "Connecting…" : "Continue with Lovable"}</Button>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Reportly? <Link to="/register" className="font-medium text-foreground underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
