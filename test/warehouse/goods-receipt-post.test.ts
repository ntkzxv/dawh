import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/warehouse/core";

const { clientQuery, postInventoryLine } = vi.hoisted(() => ({ clientQuery: vi.fn(), postInventoryLine: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: vi.fn().mockResolvedValue({ rows: [{ receiving_branch_id: 7 }], rowCount: 1 }) }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/core/db/transaction", () => ({
  withTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
  withRetryableTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
}));
vi.mock("@/lib/warehouse/ledger", () => ({ postInventoryLine }));

import { postGoodsReceipt } from "@/lib/warehouse/goods-receipts";

const actor: Actor = { id: 1, authUserId: "u", role: "MANAGER", branchIds: [7], name: "T", email: "t@x.test", image: null };
const r = (rows: Record<string, unknown>[] = []) => ({ rows, rowCount: rows.length });
const lineRow = (id: number, product_id: number) => ({ id, purchase_order_line_id: id, product_id, good_quantity: "1", unit_price: "1", serial_numbers: [], ordered_quantity: "5" });

function setup(exceeded: boolean) {
  clientQuery
    .mockResolvedValueOnce(r([{ id: 1, receiving_branch_id: 7, warehouse_id: 2, posted_at: null, purchase_order_id: 4 }])) // receipt
    .mockResolvedValueOnce(r([{ closed_at: null }])) // po
    .mockResolvedValueOnce(r()) // idempotency
    .mockResolvedValueOnce(r([lineRow(10, 9), lineRow(11, 3)])) // lines
    .mockResolvedValueOnce(exceeded ? r([{ "?column?": 1 }]) : r()); // set-based PO check
}

beforeEach(() => {
  clientQuery.mockReset().mockResolvedValue(r([{ id: 50 }]));
  postInventoryLine.mockReset();
});

describe("postGoodsReceipt", () => {
  it("runs one set-based PO quantity query and returns 409 when exceeded", async () => {
    setup(true);
    await expect(postGoodsReceipt(actor, 1, "key-12345678")).rejects.toMatchObject({ status: 409, code: "PO_QUANTITY_EXCEEDED" });
    expect(clientQuery).toHaveBeenCalledTimes(5);
    expect(postInventoryLine).not.toHaveBeenCalled();
  });

  it("posts lines in the order returned (query sorts by product_id)", async () => {
    setup(false);
    await postGoodsReceipt(actor, 1, "key-12345678").catch(() => undefined);
    const lineSql = String(clientQuery.mock.calls[3][0]);
    expect(lineSql).toContain("ORDER BY pl.product_id,gl.id");
    expect(String(clientQuery.mock.calls[4][0])).toContain("GROUP BY");
  });
});
