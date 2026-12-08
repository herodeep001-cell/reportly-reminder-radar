import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Bell, FileBarChart2, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, useMe } from "@/hooks/use-me";
import { navFor } from "@/components/app/nav";
import { canOpen, WORKSPACE_LABELS } from "@/lib/access";
import { PersonAvatar, RoleBadge, Loading } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger,
} from "@/components/ui/sidebar";

export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/login" });
    if (me.profile.account_status === "suspended") {
      await supabase.auth.signOut();
      throw redirect({ to: "/login" });
    }
    // Each role only reaches its own pages, even by typing the address.
    if (!canOpen(me.role, location.pathname)) throw redirect({ to: "/dashboard" });
  },
  pendingComponent: () => <Loading />,
  component: AppLayout,
});

function AppLayout() {
  const me = useMe();
  const qc = useQueryClient();
  const nav = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  const unread = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => {
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
      return count ?? 0;
    },
    refetchInterval: 30000,
  });

  // Apply the profile picture chosen at registration once the account exists.
  useEffect(() => {
    if (!me || me.profile.avatar_url) return;
    supabase.auth.getUser().then(async ({ data }) => {
      const pa = data.user?.user_metadata?.["pending_avatar"];
      if (typeof pa === "string" && pa.startsWith("data:image")) {
        await supabase.from("profiles").update({ avatar_url: pa }).eq("id", me.id);
        await supabase.auth.updateUser({ data: { pending_avatar: null } });
        qc.invalidateQueries({ queryKey: ["me"] });
      }
    });
  }, [me, qc]);

  if (!me) return <Loading />;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/login", replace: true });
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1.5 font-display text-lg font-bold">
            <FileBarChart2 className="size-5" /> Reportly
          </Link>
        </SidebarHeader>
        <SidebarContent>
          {navFor(me.role).map((g) => {
            const items = g.items;
            return (
              <SidebarGroup key={g.group}>
                <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {items.map((i) => (
                      <SidebarMenuItem key={i.to}>
                        <SidebarMenuButton asChild isActive={path === i.to || path.startsWith(i.to + "/")}>
                          <Link to={i.to}>
                            <i.icon /> <span>{i.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </SidebarContent>
        <SidebarFooter>
          <div className="flex items-center gap-2 rounded-md p-2">
            <PersonAvatar name={me.profile.legal_name} src={me.profile.avatar_url} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{me.profile.nickname}</p>
              <RoleBadge role={me.role} />
            </div>
            <Button size="icon" variant="ghost" onClick={signOut} aria-label="Sign out"><LogOut className="size-4" /></Button>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-muted-foreground">{WORKSPACE_LABELS[me.role]}</p>
          <Button asChild variant="ghost" size="icon" className="relative">
            <Link to="/notifications" aria-label="Notifications">
              <Bell className="size-5" />
              {!!unread.data && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                  {unread.data > 99 ? "99+" : unread.data}
                </span>
              )}
            </Link>
          </Button>
        </header>
        <div className="mx-auto w-full max-w-7xl p-4 sm:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
