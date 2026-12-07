import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Paperclip, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRequiredMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorBox } from "@/components/app/common";
import { openEvidence, uploadEvidence } from "@/lib/storage";
import { errMsg } from "@/lib/format";
export async function saveOrderReceipt(orderId: string, userId: string, file: File) {
  const path = await uploadEvidence(userId, `order-receipt/${orderId}`, file);
  const { error } = await supabase.from("delivery_evidence").insert({ order_id: orderId, user_id: userId, uploaded_by: userId, file_path: path, file_name: file.name, mime_type: file.type, evidence_kind: "receipt" });
  if (error) throw error;
}
export function OrderReceiptProof({ orderId, userId, readOnly = false }: { orderId: string; userId: string; readOnly?: boolean }) {
  const me = useRequiredMe();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["order-receipt", orderId], queryFn: async () => { const { data, error } = await supabase.from("delivery_evidence").select("*").eq("order_id", orderId).eq("evidence_kind", "receipt").order("created_at"); if (error) throw error; return data ?? []; } });
  async function upload() { if (!file) return; setBusy(true); try { await saveOrderReceipt(orderId, me.id, file); setFile(null); await qc.invalidateQueries({ queryKey: ["order-receipt", orderId] }); toast.success("Order receipt proof uploaded"); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } }
  return <div className="space-y-2">{q.error ? <ErrorBox error={q.error} /> : q.isLoading ? <p className="text-sm text-muted-foreground">Loading proof…</p> : !q.data?.length ? <p className="text-sm text-muted-foreground">No order receipt proof attached.</p> : q.data.map((e) => <Button key={e.id} variant="link" className="max-w-full justify-start px-0" onClick={() => openEvidence(e.file_path).catch((x) => toast.error(errMsg(x)))}><Paperclip /><span className="truncate">{e.file_name}</span></Button>)}
    {!readOnly && me.id === userId && <div className="space-y-2"><Label htmlFor={`receipt-${orderId}`}>Order receipt proof (JPG, PNG or PDF)</Label><Input id={`receipt-${orderId}`} type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><Button variant="outline" size="sm" disabled={!file || busy} onClick={upload}><Upload />{busy ? "Uploading…" : "Upload order receipt proof"}</Button></div>}
  </div>;
}
