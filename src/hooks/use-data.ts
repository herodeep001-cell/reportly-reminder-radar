import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Me } from "./use-me";

/** IDs of the people the viewer supervises: everyone else for the Super Admin, active downline for a Team Leader. */
export function useSupervisedIds(me: Me | null) {
  return useQuery({
    queryKey: ["supervised", me?.id, me?.role],
    enabled: !!me,
    queryFn: async (): Promise<string[]> => {
      if (!me) return [];
      if (me.isSuper) {
        const { data, error } = await supabase.from("profiles").select("id").neq("id", me.id);
        if (error) throw error;
        return (data ?? []).map((p) => p.id);
      }
      if (me.isAdmin) {
        const { data, error } = await supabase.from("team_memberships").select("member_id").eq("leader_id", me.id).eq("active", true);
        if (error) throw error;
        return (data ?? []).map((m) => m.member_id);
      }
      return [];
    },
  });
}

export function useBalances(uid: string | undefined) {
  return useQuery({
    queryKey: ["balances", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("financial_balances", { _uid: uid! });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
}

export function useOrders(opts: { userIds?: string[] | undefined; since?: string | undefined } = {}) {
  return useQuery({
    queryKey: ["orders", opts.userIds ?? "all", opts.since ?? null],
    queryFn: async () => {
      let q = supabase.from("orders").select("*").order("order_date", { ascending: false }).order("created_at", { ascending: false }).limit(5000);
      if (opts.userIds) q = q.in("user_id", opts.userIds.length ? opts.userIds : ["00000000-0000-0000-0000-000000000000"]);
      if (opts.since) q = q.gte("order_date", opts.since);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useReports(opts: { userIds?: string[] | undefined; since?: string | undefined } = {}) {
  return useQuery({
    queryKey: ["reports", opts.userIds ?? "all", opts.since ?? null],
    queryFn: async () => {
      let q = supabase.from("daily_reports").select("*").order("report_date", { ascending: false }).limit(5000);
      if (opts.userIds) q = q.in("user_id", opts.userIds.length ? opts.userIds : ["00000000-0000-0000-0000-000000000000"]);
      if (opts.since) q = q.gte("report_date", opts.since);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMisses(since?: string) {
  return useQuery({
    queryKey: ["misses", since ?? null],
    queryFn: async () => {
      let q = supabase.from("report_misses").select("*").order("miss_date", { ascending: false }).limit(5000);
      if (since) q = q.gte("miss_date", since);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}
