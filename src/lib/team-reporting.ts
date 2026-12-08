/** People who have no report for the given day, in the order they were supplied. */
export function stillToReport(memberIds: string[], reports: { user_id: string; report_date: string }[], day: string): string[] {
  const reported = new Set(reports.filter((r) => r.report_date === day).map((r) => r.user_id));
  return [...new Set(memberIds)].filter((id) => !reported.has(id));
}

/** Other people's figures arrive empty when the viewer may not see them. */
export function figureHidden(value: number | null | undefined): value is null | undefined {
  return value === null || value === undefined;
}
