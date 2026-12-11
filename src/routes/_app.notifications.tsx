import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCheck, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, ErrorBox, Loading, PageHeader, Section } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errMsg, fmtDateTime, label } from "@/lib/format";

export const Route = createFileRoute("/_app/notifications")({
  validateSearch: z.object({ view: z.string().optional() }),
  head: () => ({ meta: [{ title: "Notifications — Reportly" }, { name: "description", content: "Reportly notification history, unread updates and organisation announcements." }, { property: "og:title", content: "Notifications — Reportly" }, { property: "og:description", content: "Notification history and organisation announcements." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const qc = useQueryClient();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = useQuery({ queryKey: ["notifications", "all"], queryFn: async () => { const { data, error } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(500); if (error) throw error; return data ?? []; } });
  const announcements = useQuery({ queryKey: ["announcements", "all"], queryFn: async () => { const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  const rows = (q.data ?? []).filter((n) => search.view === "unread" ? !n.read_at : true);
  async function markRead(id: string) { const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id); if (error) toast.error(errMsg(error)); qc.invalidateQueries({ queryKey: ["notifications"] }); }
  async function markAll() { const { error } = await supabase.rpc("mark_all_notifications_read"); if (error) toast.error(errMsg(error)); else toast.success("All notifications marked as read"); qc.invalidateQueries({ queryKey: ["notifications"] }); }
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const unread = q.data?.filter((n) => !n.read_at).length ?? 0;
  return <div className="space-y-5">
    <PageHeader title="Notification Centre" description={`${unread} unread update${unread === 1 ? "" : "s"}. Your notification history is preserved.`} actions={<Button className="w-full sm:w-auto" variant="outline" disabled={!unread} onClick={markAll}><CheckCheck /> Mark all as read</Button>} />
    <Tabs value={search.view ?? "all"} onValueChange={(v) => navigate({ search: { view: v === "all" ? undefined : v } })}><TabsList className="max-w-full flex-wrap"><TabsTrigger value="all">All notifications</TabsTrigger><TabsTrigger value="unread">Unread {unread ? `(${unread})` : ""}</TabsTrigger><TabsTrigger value="announcements">Announcements</TabsTrigger></TabsList></Tabs>
    {search.view === "announcements" ? <Section title="Organisation announcements">{announcements.data?.length ? <div className="space-y-3">{announcements.data.map((a) => <div key={a.id} className="rounded-lg border p-4"><Megaphone className="size-5 text-success" /><h2 className="mt-2 font-semibold">{a.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{a.body}</p><p className="mt-2 text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</p></div>)}</div> : <EmptyState title="No announcements yet" />}</Section> : <div className="overflow-hidden rounded-lg border bg-card">{rows.length ? rows.map((n) => <div key={n.id} className={`flex gap-3 border-b p-4 last:border-0 ${!n.read_at ? "bg-success/5" : ""}`}><span className={`mt-0.5 rounded-full p-2 ${!n.read_at ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{n.read_at ? <BellOff className="size-4" /> : <Bell className="size-4" />}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{n.title}</p><span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label(n.type)}</span></div>{n.body && <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>}<p className="mt-1 text-xs text-muted-foreground">{fmtDateTime(n.created_at)}</p>{n.link && <a href={n.link} className="mt-2 inline-block text-sm font-medium text-success hover:underline" onClick={() => !n.read_at && markRead(n.id)}>Open related record</a>}</div>{!n.read_at && <Button className="shrink-0 px-2 text-xs" variant="ghost" size="sm" onClick={() => markRead(n.id)}>Mark read</Button>}</div>) : <EmptyState title={search.view === "unread" ? "You're all caught up" : "No notifications yet"} description="Report, finance, team and feedback updates will appear here." />}</div>}
  </div>;
}
