import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { PersonAvatar, StatusBadge } from "./common";

export function RelationshipCards({ memberId }: { memberId: string }) {
  const q = useQuery({
    queryKey: ["relationship-cards", memberId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_relationship_cards", { _member: memberId });
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows = q.data ?? [];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["sponsor", "team_leader"] as const).map((rel) => {
        const r = rows.find((x) => x.relation === rel);
        return (
          <Card key={rel} className="gap-0 py-4 shadow-none">
            <CardContent className="flex items-center gap-3 px-4">
              <PersonAvatar name={r?.legal_name ?? r?.entered_name} src={r?.avatar_url} className="size-12" />
              <div className="min-w-0 flex-1">
                <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-success">{rel === "sponsor" ? "Sponsor" : "Team Leader"}</p>
                <p className="truncate font-medium">{r ? (r.legal_name ?? r.entered_name) : "Not provided"}</p>
                {r?.nickname && <p className="truncate text-xs text-muted-foreground">“{r.nickname}”</p>}
                {r && !r.matched_user_id && <p className="text-xs text-muted-foreground">Not registered on Reportly</p>}
              </div>
              {r && <StatusBadge status={r.status} />}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
