// Reportly financial rules. Mirrors public.financial_balances() in the database.
export type TxnType = "allocation" | "received" | "collection" | "expense" | "remittance" | "adjustment";
export type TxnStatus = "pending" | "approved" | "rejected" | "reversed";

export interface TxnLike {
  type: TxnType;
  status: TxnStatus;
  amount: number;
  chargeable_to_collections?: boolean | null;
}

export interface Balances {
  opening: number;
  allocated: number;
  received: number;
  collected: number;
  expenses: number;
  chargeableExpenses: number;
  remitted: number;
  adjustments: number;
  /** opening + confirmed received + adjustments − approved expenses − confirmed returns */
  available: number;
  /** confirmed collections − expenses chargeable to collections − confirmed remittances */
  outstanding: number;
  pending: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function computeBalances(txns: TxnLike[], opening = 0): Balances {
  const sum = (pred: (t: TxnLike) => boolean) =>
    txns.filter((t) => t.status === "approved" && pred(t)).reduce((a, t) => a + Number(t.amount), 0);
  const allocated = sum((t) => t.type === "allocation");
  const received = sum((t) => t.type === "received");
  const collected = sum((t) => t.type === "collection");
  const expenses = sum((t) => t.type === "expense");
  const chargeableExpenses = sum((t) => t.type === "expense" && !!t.chargeable_to_collections);
  const remitted = sum((t) => t.type === "remittance");
  const adjustments = sum((t) => t.type === "adjustment");
  return {
    opening: round(opening),
    allocated: round(allocated),
    received: round(received),
    collected: round(collected),
    expenses: round(expenses),
    chargeableExpenses: round(chargeableExpenses),
    remitted: round(remitted),
    adjustments: round(adjustments),
    available: round(opening + received + adjustments - expenses - remitted),
    outstanding: round(collected - chargeableExpenses - remitted),
    pending: txns.filter((t) => t.status === "pending").length,
  };
}

export interface OrderLike {
  amount: number;
  currency: string;
  payment_status: string;
  order_date: string;
  status?: string;
}

/** Order value in the reporting currency; refunded orders never qualify. */
export function orderValue(
  orders: OrderLike[],
  reportingCurrency: string,
  rates: Record<string, number> = {},
): number {
  return round(
    orders
      .filter((o) => o.payment_status !== "refunded")
      .reduce((a, o) => {
        const rate = o.currency === reportingCurrency ? 1 : (rates[o.currency] ?? 1);
        return a + Number(o.amount) * rate;
      }, 0),
  );
}
