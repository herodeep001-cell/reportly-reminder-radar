import { describe, expect, it } from "vitest";
import { figureHidden, stillToReport } from "./team-reporting";

describe("Who still needs to report today", () => {
  const today = "2026-12-08";
  it("lists team members with no report for today", () => {
    expect(stillToReport(["a", "b", "c"], [{ user_id: "b", report_date: today }], today)).toEqual(["a", "c"]);
  });
  it("does not count yesterday's report as today's", () => {
    expect(stillToReport(["a"], [{ user_id: "a", report_date: "2026-12-07" }], today)).toEqual(["a"]);
  });
  it("is empty once everyone has reported", () => {
    expect(stillToReport(["a"], [{ user_id: "a", report_date: today }], today)).toEqual([]);
  });
});

describe("Top Earners figures", () => {
  it("treats a withheld amount as hidden, but not a zero", () => {
    expect(figureHidden(null)).toBe(true);
    expect(figureHidden(0)).toBe(false);
  });
});
