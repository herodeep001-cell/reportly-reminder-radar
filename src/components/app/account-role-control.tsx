import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRequiredMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { canAssignRole, ROLE_LABELS, type AccountRole } from "@/lib/account-roles";
import { errMsg } from "@/lib/format";
export function AccountRoleControl({ userId, role }: { userId: string; role: AccountRole }) {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!canAssignRole(me.role, role, me.id === userId)) return null;
  const next = role === "admin" ? "member" : "admin";
  async function save() { setBusy(true); const { error } = await supabase.rpc("set_account_role", { _user_id: userId, _role: next }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } await qc.invalidateQueries(); setOpen(false); toast.success(`Role changed to ${ROLE_LABELS[next]}`); }
  return <><Button variant="outline" size="sm" onClick={() => setOpen(true)}>{next === "admin" ? "Make Admin (Team Leader)" : "Make Ordinary User"}</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Change account role?</DialogTitle><DialogDescription>This account will become {ROLE_LABELS[next]}.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Confirm role change"}</Button></DialogFooter></DialogContent></Dialog></>;
}
