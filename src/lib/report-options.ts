export const PAYMENT_METHODS = ["bank_transfer", "card", "cash", "other"] as const;
export const PAYMENT_STATUSES = ["unpaid", "partially_paid", "paid", "refunded"] as const;
export const ORDER_STATUSES = ["new", "in_progress", "completed"] as const;
export const CURRENCIES = ["GBP", "EUR", "USD", "NGN", "GHS", "KES", "ZAR", "CAD"] as const;
export const PERSONAL_STATUSES = ["available", "working", "away", "on_leave"] as const;
export const ACCESS_SCOPES = [
  { key: "reports", label: "View daily reports" },
  { key: "report_history", label: "View report history" },
  { key: "orders", label: "View orders" },
  { key: "finance", label: "View financial information" },
  { key: "scouting", label: "View scouting evidence" },
  { key: "attendance", label: "View attendance" },
  { key: "full", label: "View complete member account" },
] as const;
