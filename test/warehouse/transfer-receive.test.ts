import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/warehouse/core";

const { poolQuery, clientQuery, postInventoryLine } = vi.hoisted(() => ({ poolQuery: vi.fn(), clientQuery: vi.fn(), postInventoryLine: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: poolQuery, addRequestTiming: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/core/db/transaction", () => ({
  withTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
  withRetryableTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
}));
vi.mock("@/lib/warehouse/ledger", () => ({ postInventoryLine }));
vi.mock("@/lib/warehouse/audit", () => ({ audit: vi.fn(), recordRevision: vi.fn() }));

import { postStockDocument, receiveTransfer, reverseStockDocument } from "@/lib/warehouse/stock-documents";
import { listStockTransfersPage } from "@/lib/warehouse/stock";

const mk = (role: Actor["role"], branchIds: number[]): Actor => ({ id: 1, authUserId: "u", role, branchIds, name: "T", email: "t@x.test", image: null });
const r = (rows: Record<string, unknown>[] = []) => ({ rows, rowCount: rows.length });
const SRC = { id: 10, warehouse_id: 1, branch_id: 7 };
const DST = { id: 11, warehouse_id: 2, branch_id: 8 };
const lines = [{ product_id: 5, quantity: "-3.000", serial_numbers: [] as string[] }];

let st: { received: Date | null; reversed: boolean; inserted: string[]; serialUpdates: unknown[][] };
const clientRoutes: [RegExp, (p: unknown[], sql: string) => ReturnType<typeof r>][] = [
  [/SELECT result_entity_id,request_hash FROM app\.idempotency_keys/, () => r()],
  [/INSERT INTO app\.inventory_documents\(kind,warehouse_id,reason,posted_by_id\)/, () => { st.inserted.push("source"); return r([{ id: SRC.id }]); }],
  [/INSERT INTO app\.inventory_documents\(kind,warehouse_id,reason,posted_by_id,transfer_pair_id\)/, () => { st.inserted.push("destination"); return r([{ id: DST.id }]); }],
  [/INSERT INTO app\.inventory_documents\(kind,warehouse_id,reverses_document_id/, (p) => { st.inserted.push(`reversal:${p[1]}`); return r([{ id: 100 + Number(p[1]) }]); }],
  [/SELECT transfer_pair_id FROM app\.inventory_documents WHERE id=\$1 AND kind='TRANSFER'/, (p) => r([{ transfer_pair_id: p[0] === SRC.id ? DST.id : SRC.id }])],
  [/FOR UPDATE OF d/, () => r([{ ...SRC, received_at: new Date() }, { ...DST, received_at: st.received }])],
  [/kind='REVERSAL' AND reverses_document_id=ANY/, () => r(st.reversed ? [{ x: 1 }] : [])],
  [/SELECT id,warehouse_id,kind,received_at FROM app\.inventory_documents WHERE id=ANY.*FOR UPDATE/, () => r([{ id: SRC.id, warehouse_id: 1, kind: "TRANSFER", received_at: new Date() }, { id: DST.id, warehouse_id: 2, kind: "TRANSFER", received_at: st.received }])],
  [/SELECT branch_id FROM app\.warehouses WHERE id=\$1/, (p) => r([{ branch_id: p[0] === 1 ? SRC.branch_id : DST.branch_id }])],
  [/SELECT id FROM app\.inventory_documents WHERE reverses_document_id/, () => r()],
  [/FROM app\.inventory_document_lines dl JOIN app\.inventory_documents doc/, () => r([{ warehouse_id: 1, ...lines[0] }, ...(st.received ? [{ warehouse_id: 2, product_id: 5, quantity: "3.000", serial_numbers: [] }] : [])])],
  [/FROM app\.inventory_document_lines WHERE document_id=\$1/, (p) => r(p[0] === SRC.id ? lines : p[0] === DST.id && st.received ? [{ ...lines[0], quantity: "3.000" }] : [])],
  [/UPDATE app\.inventory_documents SET received_at=now\(\)/, () => { st.received = new Date(); return r(); }],
];
const fallthrough = r();
beforeEach(() => {
  vi.resetAllMocks();
  st = { received: null, reversed: false, inserted: [], serialUpdates: [] };
  clientQuery.mockImplementation(async (sql: string, p: unknown[] = []) => {
    const route = clientRoutes.find(([re]) => re.test(sql));
    return route ? route[1](p, sql) : fallthrough;
  });
  poolQuery.mockImplementation(async (sql: string, p: unknown[]) => {
    if (/FROM app\.warehouses WHERE id=ANY/.test(sql)) return r([{ id: 1, branch_id: 7 }, { id: 2, branch_id: 8 }]);
    if (/FROM app\.products WHERE id=ANY/.test(sql)) return r([{ id: 5, serial_tracked: false }]);
    if (/FROM app\.inventory_documents doc JOIN app\.warehouses w/.test(sql)) return r([{ id: p[0], kind: "TRANSFER", warehouse_id: 1, transfer_pair_id: DST.id, branch_id: 7 }]);
    return r();
  });
});

describe("transfer create", () => {
  it("debits the source only and leaves the destination document empty", async () => {
    const admin = mk("ADMIN", []);
    const result = await postStockDocument(admin, { kind: "TRANSFER", warehouseId: 1, destinationWarehouseId: 2, reason: "Restock", lines: [{ productId: 5, quantity: "3" }] }, "key-12345678");
    expect(result).toMatchObject({ inventoryDocumentId: 10, destinationDocumentId: 11 });
    expect(st.inserted).toEqual(["source", "destination"]);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ documentId: 10, warehouseId: 1, quantity: "-3" }));
  });
});

describe("transfer receive", () => {
  it("credits the destination once with the source quantities and records the receiver", async () => {
    await receiveTransfer(mk("COUNTER_STAFF", [8]), SRC.id);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ documentId: 11, warehouseId: 2, productId: 5, quantity: "3.000" }));
    expect(st.received).not.toBeNull();
  });
  it("accepts the destination document id and ADMIN outside the branch", async () => {
    await receiveTransfer(mk("ADMIN", []), DST.id);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
  });
  it("second receive is 409 ALREADY_RECEIVED and does not credit twice", async () => {
    const manager = mk("MANAGER", [8]);
    await receiveTransfer(manager, SRC.id);
    await expect(receiveTransfer(manager, SRC.id)).rejects.toMatchObject({ status: 409, code: "ALREADY_RECEIVED" });
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
  });
  it("rejects a reversed transfer with TRANSFER_REVERSED", async () => {
    st.reversed = true;
    await expect(receiveTransfer(mk("MANAGER", [8]), SRC.id)).rejects.toMatchObject({ status: 409, code: "TRANSFER_REVERSED" });
    expect(postInventoryLine).not.toHaveBeenCalled();
  });
  it("EMPLOYEE gets 403 before any query", async () => {
    await expect(receiveTransfer(mk("EMPLOYEE", [8]), SRC.id)).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(clientQuery).not.toHaveBeenCalled();
  });
  it("a manager of another branch (including the source branch) gets 403 FORBIDDEN_BRANCH", async () => {
    await expect(receiveTransfer(mk("MANAGER", [7]), SRC.id)).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_BRANCH" });
    expect(postInventoryLine).not.toHaveBeenCalled();
  });
});

describe("transfer reversal", () => {
  it("before receive returns stock to the source only", async () => {
    await reverseStockDocument(mk("MANAGER", [7]), SRC.id, "Cancelled");
    expect(st.inserted).toEqual([`reversal:${SRC.id}`]);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ warehouseId: 1, quantity: "3.000" }));
  });
  it("after receive reverses both sides", async () => {
    st.received = new Date();
    await reverseStockDocument(mk("ADMIN", []), SRC.id, "Wrong goods");
    expect(st.inserted).toEqual([`reversal:${SRC.id}`, `reversal:${DST.id}`]);
    expect(postInventoryLine).toHaveBeenCalledTimes(2);
  });
});

describe("transfer status SQL", () => {
  it("derives IN_TRANSIT from the destination received_at and counts it", async () => {
    poolQuery.mockReset();
    poolQuery
      .mockResolvedValueOnce(r([{ total: 1, total_lines: 1, month_total: 1, reversed_total: 0, in_transit_total: 1 }]))
      .mockResolvedValueOnce(r([{ items: [] }]));
    const result = await listStockTransfersPage(mk("ADMIN", []), new URLSearchParams());
    const sql = poolQuery.mock.calls.map((c) => c[0] as string).join("\n");
    expect(sql).toContain("destination_doc.received_at IS NULL THEN 'IN_TRANSIT'");
    expect(sql.indexOf("'REVERSED'")).toBeLessThan(sql.indexOf("'IN_TRANSIT'"));
    expect(result.summary.inTransitTotal).toBe(1);
  });
});
