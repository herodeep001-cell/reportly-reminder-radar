import { format, parseISO } from "date-fns";

export function money(n: number | string | null | undefined, currency = "GBP") {
  const v = Number(n ?? 0);
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(v);
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

export function fmtDate(d: string | null | undefined, pattern = "d MMM yyyy") {
  if (!d) return "—";
  try {
    return format(parseISO(d), pattern);
  } catch {
    return d;
  }
}

export function fmtDateTime(d: string | null | undefined) {
  return fmtDate(d, "d MMM yyyy, HH:mm");
}

export function label(s: string | null | undefined) {
  if (!s) return "—";
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function daysAgoISO(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return format(d, "yyyy-MM-dd");
}

export function errMsg(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}

export const PERIODS = [
  { key: "today", label: "Today", days: 0 },
  { key: "3d", label: "Last 3 days", days: 2 },
  { key: "7d", label: "Last 7 days", days: 6 },
  { key: "30d", label: "Last 30 days", days: 29 },
  { key: "90d", label: "Last 3 months", days: 89 },
] as const;
