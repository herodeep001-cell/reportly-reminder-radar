import { describe, expect, it } from "vitest";
import { computeBalances, orderValue, type TxnLike } from "./finance";

describe("financial balances", () => {
  it("matches the spec example: allocated 500, received 400, expenses 120, returned 30 → 250", () => {
    const txns: TxnLike[] = [
      { type: "allocation", status: "approved", amount: 500 },
      { type: "received", status: "approved", amount: 400 },
      { type: "expense", status: "approved", amount: 120 },
      { type: "remittance", status: "approved", amount: 30 },
    ];
    const b = computeBalances(txns);
    expect(b.available).toBe(250);
    expect(b.allocated).toBe(500);
  });

  it("does not count allocated money as received", () => {
    const b = computeBalances([{ type: "allocation", status: "approved", amount: 500 }]);
    expect(b.available).toBe(0);
  });

  it("only approved transactions affect balances", () => {
    const b = computeBalances([
      { type: "received", status: "pending", amount: 100 },
      { type: "received", status: "rejected", amount: 100 },
      { type: "received", status: "reversed", amount: 100 },
    ]);
    expect(b.available).toBe(0);
    expect(b.pending).toBe(1);
  });

  it("outstanding remittance = collections − chargeable expenses − remittances", () => {
    const b = computeBalances([
      { type: "collection", status: "approved", amount: 300 },
      { type: "expense", status: "approved", amount: 50, chargeable_to_collections: true },
      { type: "expense", status: "approved", amount: 20 },
      { type: "remittance", status: "approved", amount: 100 },
    ]);
    expect(b.outstanding).toBe(150);
  });

  it("includes the confirmed opening balance", () => {
    expect(computeBalances([{ type: "received", status: "approved", amount: 10 }], 90).available).toBe(100);
  });
});

describe("order value", () => {
  it("excludes refunded orders and is not cash collected", () => {
    const v = orderValue(
      [
        { amount: 100, currency: "GBP", payment_status: "unpaid", order_date: "2026-01-01" },
        { amount: 50, currency: "GBP", payment_status: "refunded", order_date: "2026-01-01" },
      ],
      "GBP",
    );
    expect(v).toBe(100);
  });

  it("converts other currencies with the configured rate", () => {
    expect(orderValue([{ amount: 100, currency: "USD", payment_status: "paid", order_date: "x" }], "GBP", { USD: 0.8 })).toBe(80);
  });
});
