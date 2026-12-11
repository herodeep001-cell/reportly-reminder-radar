import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Bell, FileBarChart2, LogOut, MoreHorizontal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, useMe } from "@/hooks/use-me";
import { navFor } from "@/components/app/nav";
import { canOpen, WORKSPACE_LABELS } from "@/lib/access";
import { PersonAvatar, RoleBadge, Loading } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger,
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
    // Keep route-level role authorization independent from the visual navigation.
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
  const mobilePriority = me?.role === "member" ? ["/dashboard", "/report", "/orders", "/finances"] : me?.role === "admin" ? ["/dashboard", "/team", "/reports", "/orders"] : ["/dashboard", "/people", "/teams", "/approvals"];
  const mobileItems = navFor(me?.role ?? "member").flatMap((g) => g.items);\n  const mobileShortcuts = mobilePriority.map((to) => mobileItems.find((item) => item.to === to)).filter((item): item is NonNullable<typeof item> => !!item);

  const unread = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => {
      const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 30000,
  });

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
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Sidebar className="border-r border-sidebar-border/70">
        <SidebarHeader className="px-4 pb-5 pt-5">
          <Link to="/dashboard" className="group flex items-center gap-3 rounded-xl px-1 py-1.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm transition-transform group-hover:scale-[1.03]">
              <FileBarChart2 className="size-5" strokeWidth={2.3} />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[17px] font-extrabold tracking-tight text-sidebar-foreground">Reportly</span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.17em] text-sidebar-foreground/50">Work intelligence</span>
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-2">
          {navFor(me.role).map((g) => (
            <SidebarGroup key={g.group} className="px-2 py-2">
              <SidebarGroupLabel className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-sidebar-foreground/45">{g.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {g.items.map((i) => (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton
                        asChild
                        tooltip={i.label}
                        isActive={path === i.to || path.startsWith(i.to + "/")}
                        className="h-10 rounded-lg px-3 font-medium text-sidebar-foreground/75 data-[active=true]:bg-sidebar-primary/12 data-[active=true]:text-sidebar-primary data-[active=true]:shadow-[inset_2px_0_0_var(--sidebar-primary)] hover:text-sidebar-foreground"
                      >
                        <Link to={i.to}>
                          <i.icon strokeWidth={1.8} />
                          <span>{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="p-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/40 p-2.5">
            <PersonAvatar name={me.profile.legal_name} src={me.profile.avatar_url} className="size-9 shrink-0 ring-2 ring-sidebar-border" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-sidebar-foreground">{me.profile.nickname}</p>
              <RoleBadge role={me.role} />
            </div>
            <Button size="icon" variant="ghost" onClick={signOut} aria-label="Sign out" className="size-8 shrink-0 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"><LogOut className="size-4" /></Button>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <SidebarTrigger className="rounded-lg" />
          <div className="h-5 w-px bg-border" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">{WORKSPACE_LABELS[me.role]}</p>
            <p className="hidden text-[11px] text-muted-foreground sm:block">Your workspace · Updated as activity comes in</p>
          </div>
          <Button asChild variant="ghost" size="icon" className="relative size-9 rounded-xl text-muted-foreground hover:text-foreground">
            <Link to="/notifications" aria-label="Notifications">
              <Bell className="size-[18px]" />
              {!!unread.data && <span className="absolute right-1 top-1 flex min-w-[17px] items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[9px] font-bold leading-[13px] text-destructive-foreground">{unread.data > 99 ? "99+" : unread.data}</span>}
            </Link>
          </Button>
          <div className="hidden h-8 w-px bg-border sm:block" />
          <div className="hidden items-center gap-2 sm:flex">
            <PersonAvatar name={me.profile.legal_name} src={me.profile.avatar_url} className="size-8" />
            <span className="max-w-32 truncate text-xs font-medium text-muted-foreground">{me.profile.nickname}</span>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 overflow-x-clip px-3 pb-24 pt-4 sm:px-6 sm:pt-8 sm:pb-24 lg:px-9 lg:py-9">
          <Outlet />
        </main>
        <nav aria-label="Mobile primary navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 px-1 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] backdrop-blur-2xl shadow-[0_-8px_28px_-20px_rgba(15,23,42,.28)] md:hidden">
          <div className="mx-auto grid max-w-xl grid-cols-5 gap-1">
            {mobileShortcuts.map((item) => {
              const active = path === item.to || path.startsWith(item.to + "/");
              return <Link key={item.to} to={item.to} aria-current={active ? "page" : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-[10px] font-semibold transition-colors ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}>
                <item.icon className="size-5" strokeWidth={active ? 2.4 : 1.8} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>;
            })}
            <SidebarTrigger aria-label="More navigation" className="flex h-auto w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-muted-foreground hover:bg-muted">
              <MoreHorizontal className="size-5" />
              <span className="text-[10px] font-medium">More</span>
            </SidebarTrigger>
          </div>
        </nav>
      </SidebarInset>
    </SidebarProvider>
  );
}
