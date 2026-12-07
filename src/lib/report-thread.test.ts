import { expect, it } from "vitest";
import type { Tables } from "@/integrations/supabase/types";
import { groupReportChanges } from "./report-thread";
const change = (id: string, version: number): Tables<"report_change_logs"> => ({ id, version, report_id: "report", user_id: "user", field: "prospects_scouted", old_value: "1", new_value: "2", edited_by: "user", editor_name: "Editor", reason: "Correction", created_at: "2026-12-07T10:00:00Z" });
it("groups fields from one edit into one chronological thread entry", () => {
 const groups=groupReportChanges([change("a", 3),change("b",2),change("c",2)]);
 expect(groups.map((g)=>g.version)).toEqual([2,3]);
 expect(groups[0]?.fields.map((f)=>f.id)).toEqual(["b","c"]);
});
