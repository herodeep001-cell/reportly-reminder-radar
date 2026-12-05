import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Reportly — Daily reporting & team accountability" }, { name: "description", content: "Daily reports, orders, finances, attendance and team performance in one place." }, { property: "og:title", content: "Reportly — Daily reporting & team accountability" }, { property: "og:description", content: "Daily reports, orders, finances, attendance and team performance in one place." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    throw redirect({ to: data.session ? "/dashboard" : "/login" });
  },
});
