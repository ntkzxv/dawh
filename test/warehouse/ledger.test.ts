import { describe, expect, it, vi } from "vitest";

import { postInventoryLine } from "@/lib/warehouse/ledger";

const line = { documentId: 1, warehouseId: 2, productId: 3, quantity: "-5" };
const clientWith = (balance: () => Promise<unknown>) => {
  const query = vi.fn()
    .mockImplementationOnce(balance)
    .mockResolvedValueOnce({ rows: [{ id: 77 }], rowCount: 1 })
    .mockResolvedValueOnce({ rows: [], rowCount: 1 });
  return { query } as never as import("pg").PoolClient & { query: typeof query };
};

describe("postInventoryLine", () => {
  it("uses a guarded UPDATE for a negative delta, then writes line and movement", async () => {
    const client = clientWith(async () => ({ rows: [{ quantity: "1" }], rowCount: 1 }));
    await expect(postInventoryLine(client, line)).resolves.toBe(77);
    const sqls = client.query.mock.calls.map(([sql]) => String(sql));
    expect(sqls).toHaveLength(3);
    expect(sqls[0]).toContain("UPDATE app.stock_balances");
    expect(sqls[0]).not.toContain("ON CONFLICT");
    expect(client.query.mock.calls[0][1]).toEqual([2, 3, "-5"]);
  });

  it("uses one upsert statement for a positive delta", async () => {
    const client = clientWith(async () => ({ rows: [{ quantity: "5" }], rowCount: 1 }));
    await postInventoryLine(client, { ...line, quantity: "5" });
    expect(String(client.query.mock.calls[0][0])).toContain("ON CONFLICT (warehouse_id, product_id) DO UPDATE");
  });

  it("throws 409 INSUFFICIENT_STOCK when the guard rejects the update", async () => {
    const client = clientWith(async () => ({ rows: [], rowCount: 0 }));
    await expect(postInventoryLine(client, line)).rejects.toMatchObject({ status: 409, code: "INSUFFICIENT_STOCK" });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("rethrows other database errors", async () => {
    const client = clientWith(async () => { throw Object.assign(new Error("boom"), { code: "40P01" }); });
    await expect(postInventoryLine(client, line)).rejects.toMatchObject({ code: "40P01" });
  });
});
