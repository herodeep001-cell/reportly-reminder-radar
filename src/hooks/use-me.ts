import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Role = "super_admin" | "admin" | "member";
export type Profile = Tables<"profiles">;

export interface Me {
  id: string;
  email: string;
  profile: Profile;
  roles: Role[];
  role: Role;
  isSuper: boolean;
  isAdmin: boolean;
}

export const meQuery = {
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data: u } = await supabase.auth.getUser();
    const user = u.user;
    if (!user) return null;
    const [{ data: profile, error }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (error) throw error;
    const r = (roles ?? []).map((x) => x.role as Role);
    const role: Role = r.includes("super_admin") ? "super_admin" : r.includes("admin") ? "admin" : "member";
    return {
      id: user.id,
      email: user.email ?? profile.email,
      profile,
      roles: r,
      role,
      isSuper: role === "super_admin",
      isAdmin: role === "admin",
    };
  },
};

export function useMe() {
  const q = useQuery(meQuery);
  return q.data ?? null;
}

export function useRequiredMe(): Me {
  const me = useMe();
  if (!me) throw new Error("Not signed in");
  return me;
}

export type PersonLite = Pick<Profile, "id" | "legal_name" | "nickname" | "avatar_url" | "email" | "personal_status" | "account_status" | "created_at">;

/** Every profile the signed-in user is allowed to see (RLS decides). */
export function usePeople() {
  return useQuery({
    queryKey: ["people"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, legal_name, nickname, avatar_url, email, personal_status, account_status, created_at")
        .order("legal_name");
      if (error) throw error;
      const map = new Map<string, PersonLite>();
      (data ?? []).forEach((p) => map.set(p.id, p));
      return { list: data ?? [], map };
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("organisation_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
}

/** Active team memberships visible to the user. */
export function useTeams() {
  return useQuery({
    queryKey: ["teams"],
    queryFn: async () => {
      const { data, error } = await supabase.from("team_memberships").select("*").eq("active", true);
      if (error) throw error;
      return data ?? [];
    },
  });
}
