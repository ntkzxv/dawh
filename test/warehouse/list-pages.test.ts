import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/warehouse/core";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: query }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));

import { listInventoryProducts } from "@/lib/warehouse/inventory-read";
import { listBalancesPage, listLedgerPage, listStockTransfersPage } from "@/lib/warehouse/stock";

const actor: Actor = {
  id: 1, authUserId: "u1", role: "MANAGER", branchIds: [7],
  name: "M", email: "m@example.test", image: null,
};
const result = (rows: Record<string, unknown>[]) => ({ rows, rowCount: rows.length });
const items = [{ id: 2 }, { id: 1 }];

beforeEach(() => query.mockReset());

describe("split count/page queries", () => {
  it("inventory: count has no branch_stock and no limit params; page has lateral", async () => {
    query.mockResolvedValueOnce(result([{ total: 12 }])).mockResolvedValueOnce(result([{ items }]));
    const page = await listInventoryProducts(actor, new URLSearchParams("page=2&limit=2&q=abc&status=in_stock"));
    expect(page.items).toEqual(items);
    expect(page.page.total).toBe(12);
    const [[countSql, countParams], [pageSql, pageParams]] = query.mock.calls;
    expect(countSql).toContain("COUNT(*)::integer AS total");
    expect(countSql).not.toContain("branch_stock");
    expect(countParams).toEqual([false, [7], null, null, "abc", "in_stock"]);
    expect(pageSql).toContain("LEFT JOIN LATERAL");
    expect(pageParams).toEqual([...countParams, 2, 2]);
  });

  it("balances: count wraps the select, page keeps to_jsonb and limit/offset", async () => {
    query.mockResolvedValueOnce(result([{ total: 3 }])).mockResolvedValueOnce(result([{ items }]));
    const page = await listBalancesPage(actor, new URLSearchParams("limit=2"));
    expect(page.items).toEqual(items);
    expect(page.page.total).toBe(3);
    const [[countSql, countParams], [pageSql, pageParams]] = query.mock.calls;
    expect(countSql).toContain("COUNT(*)::integer AS total FROM (SELECT sb.warehouse_id");
    expect(countParams).toHaveLength(5);
    expect(pageSql).toContain("to_jsonb(rows)");
    expect(pageSql).toContain("LIMIT $6 OFFSET $7");
    expect(pageParams).toEqual([...countParams, 2, 0]);
  });

  it("ledger: count and page params line up", async () => {
    query.mockResolvedValueOnce(result([{ total: 5 }])).mockResolvedValueOnce(result([{ items }]));
    const page = await listLedgerPage(actor, new URLSearchParams("limit=2&q=x"));
    expect(page.items).toEqual(items);
    expect(page.page.total).toBe(5);
    const [[countSql, countParams], [pageSql, pageParams]] = query.mock.calls;
    expect(countSql).toContain("COUNT(*)::integer AS total FROM (SELECT sm.id");
    expect(pageSql).toContain("ORDER BY sm.id DESC LIMIT $10 OFFSET $11");
    expect(countParams).toHaveLength(9);
    expect(pageParams).toEqual([...countParams, 2, 0]);
  });

  it("transfers: stats from one query, page from the other, q uses document lines", async () => {
    query
      .mockResolvedValueOnce(result([{ total: 4, total_lines: 9, month_total: 2, reversed_total: 1 }]))
      .mockResolvedValueOnce(result([{ items }]));
    const page = await listStockTransfersPage(actor, new URLSearchParams("limit=2&q=cam"));
    expect(page.items).toEqual(items);
    expect(page.page.total).toBe(4);
    expect(page.summary).toEqual({ total: 4, totalLines: 9, monthTotal: 2, reversedTotal: 1 });
    const [[statsSql, statsParams], [pageSql, pageParams]] = query.mock.calls;
    expect(statsSql).toContain("FROM app.inventory_document_lines l");
    expect(statsSql).not.toContain("jsonb_array_elements");
    expect(statsSql).not.toContain("serial_numbers");
    expect(pageSql).toContain("serial_numbers");
    expect(statsParams).toEqual([false, [7], null, null, null, "%cam%"]);
    expect(pageParams).toEqual([...statsParams, 2, 0]);
  });
});
