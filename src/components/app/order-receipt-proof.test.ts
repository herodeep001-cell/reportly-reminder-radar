import { expect, it, vi } from "vitest";
const { insert, upload } = vi.hoisted(() => ({ insert: vi.fn().mockResolvedValue({ error: null }), upload: vi.fn().mockResolvedValue("owner/order-receipt/order/proof.png") }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert }) } }));
vi.mock("@/lib/storage", () => ({ uploadEvidence: upload, openEvidence: vi.fn() }));
import { saveOrderReceipt } from "./order-receipt-proof";
it("stores order-received proof separately from delivery proof and links it to the order", async () => {
 const file = new File(["test"], "proof.png", { type: "image/png" });
 await saveOrderReceipt("order", "owner", file);
 expect(upload).toHaveBeenCalledWith("owner", "order-receipt/order", file);
 expect(insert).toHaveBeenCalledWith(expect.objectContaining({ order_id: "order", user_id: "owner", evidence_kind: "receipt" }));
});
