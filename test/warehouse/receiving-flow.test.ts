import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/warehouse/core";

// SQL-routed fakes: pool and transaction client share one stateful router, so each step's ids
// flow into the next step exactly as they would from the database.
const { poolQuery, clientQuery, postInventoryLine } = vi.hoisted(() => ({ poolQuery: vi.fn(), clientQuery: vi.fn(), postInventoryLine: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: poolQuery, addRequestTiming: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/core/db/transaction", () => ({
  withTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
  withRetryableTransaction: (work: (client: unknown) => unknown) => work({ query: clientQuery }),
}));
vi.mock("@/lib/warehouse/ledger", () => ({ postInventoryLine }));
vi.mock("@/lib/warehouse/audit", () => ({ audit: vi.fn(), recordRevision: vi.fn() }));
vi.mock("@/lib/warehouse/media", () => ({ attachEvidence: vi.fn() }));
vi.mock("@/lib/warehouse/document-support", () => ({ duplicateWarnings: vi.fn().mockResolvedValue([]) }));

import { createPurchaseOrder } from "@/lib/warehouse/purchase-orders";
import { createSupplierReceipt } from "@/lib/warehouse/supplier-receipts";
import { confirmDelivery, createCarrierReceipt } from "@/lib/warehouse/carrier-receipts";
import { createGoodsReceipt, postGoodsReceipt } from "@/lib/warehouse/goods-receipts";

const mk = (role: Actor["role"], branchIds: number[] = [7]): Actor => ({ id: 1, authUserId: "u", role, branchIds, name: "T", email: "t@x.test", image: null });
const manager = mk("MANAGER");
const otherBranch = mk("MANAGER", [8]);
const counter = mk("COUNTER_STAFF");
const employee = mk("EMPLOYEE");

const r = (rows: Record<string, unknown>[] = []) => ({ rows, rowCount: rows.length });
type Res = ReturnType<typeof r>;
type Route = [RegExp, (p: unknown[]) => Res];

const ID = { po: 11, poLine: 21, product: 9, supplier: 5, sr: 101, cr: 31, dc: 51, gr: 41, grLine: 61, issue: 71, doc: 81, warehouse: 2, branch: 7 };
const KEY = "key-12345678";

let st: { po: { closed_at: Date | null; supplier_id: number }; confirmed: boolean; posted: boolean; exceeded: boolean; serialTracked: boolean; grLines: Record<string, unknown>[]; keys: Map<string, { operation: string; result_entity_id: number }> };
let overrides: Route[];

const routes = (): Route[] => [
  // purchase order
  [/FROM app\.suppliers WHERE id/, () => r([{ x: 1 }])],
  [/role='CEO'/, () => r([{ x: 1 }])],
  [/FROM app\.products WHERE active/, (p) => r((p[0] as number[]).map((id) => ({ id })))],
  [/INSERT INTO app\.purchase_orders/, () => r([{ id: ID.po }])],
  [/SELECT po\.\*,s\.code/, () => r([{ id: ID.po, supplier_id: ID.supplier }])],
  [/FROM app\.purchase_orders WHERE/, () => r([{ id: ID.po, ...st.po }])],
  [/FROM app\.purchase_order_lines WHERE purchase_order_id/, () => r([{ id: ID.poLine, product_id: ID.product }])],
  // supplier receipt
  [/INSERT INTO app\.supplier_receipts/, () => r([{ id: ID.sr }])],
  [/SELECT \* FROM app\.supplier_receipts WHERE id/, (p) => r([{ id: p[0] }])],
  // carrier receipt + delivery confirmation
  [/INSERT INTO app\.carrier_receipts/, () => r([{ id: ID.cr }])],
  [/SELECT cr\.\*,po\.record_no AS purchase_order_no,dc\.receiving_branch_id FROM/, (p) => r([{ id: p[0], receiving_branch_id: st.confirmed ? ID.branch : null }])],
  [/SELECT id FROM app\.carrier_receipts WHERE id=\$1 FOR UPDATE/, (p) => r([{ id: p[0] }])],
  [/SELECT id FROM app\.delivery_confirmations/, () => r(st.confirmed ? [{ id: ID.dc }] : [])],
  [/FROM app\.branches WHERE id/, () => r([{ id: ID.branch }])],
  [/INSERT INTO app\.delivery_confirmations/, () => { st.confirmed = true; return r([{ id: ID.dc }]); }],
  [/SELECT \* FROM app\.delivery_confirmations WHERE id/, (p) => r([{ id: p[0], receiving_branch_id: ID.branch }])],
  // goods receipt (count)
  [/FROM app\.carrier_receipts cr JOIN app\.delivery_confirmations dc/, () => r(st.confirmed ? [{ purchase_order_id: ID.po, receiving_branch_id: ID.branch }] : [])],
  [/FROM app\.warehouses WHERE id/, () => r([{ id: ID.warehouse }])],
  [/SELECT pl\.id,p\.serial_tracked/, () => r([{ id: ID.poLine, serial_tracked: st.serialTracked }])],
  [/INSERT INTO app\.goods_receipts\(/, () => r([{ id: ID.gr }])],
  [/INSERT INTO app\.goods_receipt_lines/, () => r([{ id: ID.grLine }])],
  [/sum\(damaged_quantity/, () => r([{ quantity: "1" }])],
  [/INSERT INTO app\.issue_reports/, () => r([{ id: ID.issue }])],
  [/SELECT gr\.\*,cr\.purchase_order_id,cr\.record_no AS carrier_receipt_no/, (p) => r([{ id: p[0], receiving_branch_id: ID.branch, posted_at: st.posted ? new Date() : null, purchase_order_id: ID.po }])],
  // post
  [/FOR UPDATE OF gr/, (p) => r([{ id: p[0], carrier_receipt_id: ID.cr, receiving_branch_id: ID.branch, warehouse_id: ID.warehouse, posted_at: st.posted ? new Date() : null, purchase_order_id: ID.po }])],
  [/FROM app\.idempotency_keys WHERE key/, (p) => { const k = st.keys.get(p[0] as string); return r(k ? [k] : []); }],
  [/INSERT INTO app\.idempotency_keys/, (p) => { st.keys.set(p[0] as string, { operation: p[2] as string, result_entity_id: p[3] as number }); return r(); }],
  [/FROM app\.inventory_documents WHERE goods_receipt_id/, () => r([{ id: ID.doc }])],
  [/ORDER BY pl\.product_id/, () => r(st.grLines)],
  [/LEFT JOIN \(/, () => r(st.exceeded ? [{ x: 1 }] : [])],
  [/INSERT INTO app\.inventory_documents/, () => r([{ id: ID.doc }])],
  [/UPDATE app\.goods_receipts SET posted_at/, () => { st.posted = true; return r(); }],
];

const fake = (sql: string, params: unknown[] = []) => {
  for (const [re, fn] of [...overrides, ...routes()]) if (re.test(sql)) return Promise.resolve(fn(params));
  return Promise.resolve(r());
};
const calls = (mock: typeof clientQuery, re: RegExp) => mock.mock.calls.filter(([sql]) => re.test(String(sql))).map(([, params]) => params as unknown[]);

const poBody = () => ({ supplierId: ID.supplier, orderedByCeoId: 3, orderedAt: "2026-05-01", lines: [{ productId: ID.product, quantity: 5, unitPrice: "10.50" }] });
const supplierBody = (over: Record<string, unknown> = {}) => ({ purchaseOrderId: ID.po, supplierId: ID.supplier, externalDocNo: "INV-001", documentDate: "2026-05-02", lines: [{ purchaseOrderLineId: ID.poLine, quantity: 5, unitPrice: "10.50" }], mediaAssetIds: [1], ...over });
const carrierBody = (over: Record<string, unknown> = {}) => ({ purchaseOrderCode: "po-0001", externalDocNo: "WB-9", packageCount: 2, mediaAssetIds: [1], ...over });
const deliveryBody = (over: Record<string, unknown> = {}) => ({ receivingBranchId: ID.branch, actualPackageCount: 2, packageCondition: "Sealed", ...over });
const countBody = (over: Record<string, unknown> = {}) => ({ carrierReceiptId: ID.cr, warehouseId: ID.warehouse, lines: [{ purchaseOrderLineId: ID.poLine, goodQuantity: 3 }], ...over });

beforeEach(() => {
  st = { po: { closed_at: null, supplier_id: ID.supplier }, confirmed: true, posted: false, exceeded: false, serialTracked: false, keys: new Map(),
    grLines: [{ id: ID.grLine, purchase_order_line_id: ID.poLine, product_id: ID.product, good_quantity: "3", unit_price: "10", serial_numbers: [], ordered_quantity: "5" }] };
  overrides = [];
  poolQuery.mockReset().mockImplementation(fake);
  clientQuery.mockReset().mockImplementation(fake);
  postInventoryLine.mockReset();
});

const forbidden = { status: 403, code: "FORBIDDEN" };
const badRequest = { status: 400, code: "VALIDATION_ERROR" };

describe("1. createPurchaseOrder", () => {
  it("creates the PO and its lines, recorded by the actor", async () => {
    const po = await createPurchaseOrder(manager, poBody());
    expect(po).toMatchObject({ id: ID.po });
    expect(calls(clientQuery, /INSERT INTO app\.purchase_orders/)[0]).toEqual([ID.supplier, "2026-05-01", 3, manager.id, null]);
    expect(calls(clientQuery, /INSERT INTO app\.purchase_order_lines/)).toEqual([[ID.po, ID.product, "5", "10.50"]]);
  });

  it.each([
    ["employee", () => createPurchaseOrder(employee, poBody()), forbidden],
    ["no lines", () => createPurchaseOrder(manager, { ...poBody(), lines: [] }), badRequest],
    ["zero quantity", () => createPurchaseOrder(manager, { ...poBody(), lines: [{ productId: 9, quantity: 0, unitPrice: "1" }] }), badRequest],
    ["negative price", () => createPurchaseOrder(manager, { ...poBody(), lines: [{ productId: 9, quantity: 1, unitPrice: "-1" }] }), badRequest],
    ["duplicate product", () => createPurchaseOrder(manager, { ...poBody(), lines: [{ productId: 9, quantity: 1, unitPrice: "1" }, { productId: 9, quantity: 2, unitPrice: "1" }] }), badRequest],
    ["bad date", () => createPurchaseOrder(manager, { ...poBody(), orderedAt: "01/05/2026" }), badRequest],
    ["missing supplier id", () => createPurchaseOrder(manager, { ...poBody(), supplierId: undefined }), badRequest],
  ])("rejects: %s", async (_name, run, expected) => {
    await expect(run()).rejects.toMatchObject(expected);
    expect(clientQuery).not.toHaveBeenCalled();
  });

  it("rejects an inactive supplier, a non-CEO orderer and unknown products", async () => {
    overrides = [[/FROM app\.suppliers WHERE id/, () => r()]];
    await expect(createPurchaseOrder(manager, poBody())).rejects.toMatchObject({ details: { supplierId: expect.any(String) } });
    overrides = [[/role='CEO'/, () => r()]];
    await expect(createPurchaseOrder(manager, poBody())).rejects.toMatchObject({ details: { orderedByCeoId: expect.any(String) } });
    overrides = [[/FROM app\.products WHERE active/, () => r()]];
    await expect(createPurchaseOrder(manager, poBody())).rejects.toMatchObject({ details: { lines: expect.any(String) } });
    expect(clientQuery).not.toHaveBeenCalled();
  });
});

describe("2. createSupplierReceipt", () => {
  it("links the receipt to the PO with document no., date and lines", async () => {
    const out = await createSupplierReceipt(counter, supplierBody());
    expect(out).toMatchObject({ id: ID.sr, warnings: [] });
    expect(calls(clientQuery, /INSERT INTO app\.supplier_receipts/)[0]).toEqual([ID.po, ID.supplier, "INV-001", "2026-05-02", null, null, counter.id]);
    expect(calls(clientQuery, /INSERT INTO app\.supplier_receipt_lines/)).toEqual([[ID.sr, ID.poLine, ID.product, "5", "10.50"]]);
  });

  it.each([
    ["employee role", () => createSupplierReceipt(employee, supplierBody()), forbidden],
    ["no lines", () => createSupplierReceipt(manager, supplierBody({ lines: [] })), badRequest],
    ["bad document date", () => createSupplierReceipt(manager, supplierBody({ documentDate: "2026-13-45" })), badRequest],
    ["supplier differs from the PO", () => createSupplierReceipt(manager, supplierBody({ supplierId: 6 })), badRequest],
    ["line from another PO", () => createSupplierReceipt(manager, supplierBody({ lines: [{ purchaseOrderLineId: 999, quantity: 1 }] })), badRequest],
  ])("rejects: %s", async (_name, run, expected) => {
    await expect(run()).rejects.toMatchObject(expected);
    expect(calls(clientQuery, /INSERT INTO app\.supplier_receipts/)).toHaveLength(0);
  });

  it("rejects a closed PO with 409 PO_CLOSED and an unknown PO with 404", async () => {
    st.po.closed_at = new Date();
    await expect(createSupplierReceipt(manager, supplierBody())).rejects.toMatchObject({ status: 409, code: "PO_CLOSED" });
    overrides = [[/FROM app\.purchase_orders WHERE/, () => r()]];
    await expect(createSupplierReceipt(manager, supplierBody())).rejects.toMatchObject({ status: 404 });
  });

  it("detects a PO closed between the read and the row lock (PO_CHANGED)", async () => {
    poolQuery.mockImplementation((sql: string, p: unknown[]) => fake(sql, p));
    clientQuery.mockImplementation((sql: string, p: unknown[]) => /FROM app\.purchase_orders WHERE/.test(sql) ? Promise.resolve(r([{ closed_at: new Date(), supplier_id: ID.supplier }])) : fake(sql, p));
    await expect(createSupplierReceipt(manager, supplierBody())).rejects.toMatchObject({ status: 409, code: "PO_CHANGED" });
  });
});

describe("3. createCarrierReceipt + confirmDelivery", () => {
  it("resolves the PO by (uppercased) code and stores carrier details", async () => {
    const out = await createCarrierReceipt(employee, carrierBody({ carrierName: "Kerry", lines: [{ productId: ID.product, quantity: 5 }] }));
    expect(out).toMatchObject({ id: ID.cr, warnings: [] });
    expect(calls(poolQuery, /WHERE record_no=\$1/)).toEqual([["PO-0001"]]);
    expect(calls(clientQuery, /INSERT INTO app\.carrier_receipts/)[0]?.[0]).toBe(ID.po);
    expect(calls(clientQuery, /INSERT INTO app\.carrier_receipt_lines/)).toEqual([[ID.cr, ID.product, "5"]]);
  });

  it.each([
    ["missing PO code", () => createCarrierReceipt(manager, carrierBody({ purchaseOrderCode: "" })), badRequest],
    ["lines not an array", () => createCarrierReceipt(manager, carrierBody({ lines: "x" })), badRequest],
    ["negative package count", () => createCarrierReceipt(manager, carrierBody({ packageCount: -1 })), badRequest],
  ])("rejects: %s", async (_name, run, expected) => {
    await expect(run()).rejects.toMatchObject(expected);
  });

  it("rejects an unknown PO (404) and a closed PO (409)", async () => {
    overrides = [[/FROM app\.purchase_orders WHERE/, () => r()]];
    await expect(createCarrierReceipt(manager, carrierBody())).rejects.toMatchObject({ status: 404 });
    overrides = [];
    st.po.closed_at = new Date();
    await expect(createCarrierReceipt(manager, carrierBody())).rejects.toMatchObject({ status: 409, code: "PO_CLOSED" });
  });

  it("confirmDelivery records the receiving branch and package count", async () => {
    st.confirmed = false;
    const out = await confirmDelivery(manager, ID.cr, deliveryBody());
    expect(out).toMatchObject({ id: ID.dc });
    expect(calls(clientQuery, /INSERT INTO app\.delivery_confirmations/)[0]).toEqual([ID.cr, ID.branch, manager.id, 2, "Sealed", null]);
  });

  it("confirmDelivery: wrong branch 403, missing count/condition 400, unknown carrier 404, repeat 409, inactive branch 400", async () => {
    st.confirmed = false;
    await expect(confirmDelivery(otherBranch, ID.cr, deliveryBody())).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_BRANCH" });
    await expect(confirmDelivery(manager, ID.cr, deliveryBody({ actualPackageCount: undefined }))).rejects.toMatchObject(badRequest);
    await expect(confirmDelivery(manager, ID.cr, deliveryBody({ packageCondition: " " }))).rejects.toMatchObject(badRequest);
    overrides = [[/SELECT id FROM app\.carrier_receipts WHERE id=\$1 FOR UPDATE/, () => r()]];
    await expect(confirmDelivery(manager, ID.cr, deliveryBody())).rejects.toMatchObject({ status: 404 });
    overrides = [[/FROM app\.branches WHERE id/, () => r()]];
    await expect(confirmDelivery(manager, ID.cr, deliveryBody())).rejects.toMatchObject(badRequest);
    overrides = [];
    st.confirmed = true;
    await expect(confirmDelivery(manager, ID.cr, deliveryBody())).rejects.toMatchObject({ status: 409, code: "ALREADY_CONFIRMED" });
  });
});

describe("4a. createGoodsReceipt (count)", () => {
  it("stores good quantities against the confirmed branch/warehouse", async () => {
    const out = await createGoodsReceipt(counter, countBody());
    expect(out).toMatchObject({ id: ID.gr });
    expect(calls(clientQuery, /INSERT INTO app\.goods_receipts\(/)[0]).toEqual([ID.cr, ID.branch, ID.warehouse, counter.id, null]);
    expect(calls(clientQuery, /INSERT INTO app\.goods_receipt_lines/)[0]).toEqual([ID.gr, ID.poLine, "3", "0", "0", [], null]);
    expect(calls(clientQuery, /INSERT INTO app\.receipt_discrepancies/)).toHaveLength(0);
  });

  it("damaged quantity needs photos and an issue, then raises a discrepancy + issue report", async () => {
    const lines = [{ purchaseOrderLineId: ID.poLine, goodQuantity: 2, damagedQuantity: 1, note: "dented" }];
    await expect(createGoodsReceipt(manager, countBody({ lines }))).rejects.toMatchObject({ details: { mediaAssetIds: expect.any(String) } });
    await expect(createGoodsReceipt(manager, countBody({ lines, mediaAssetIds: [1] }))).rejects.toMatchObject(badRequest); // issueTitle missing
    await createGoodsReceipt(manager, countBody({ lines, mediaAssetIds: [1], issueTitle: "Dented box", issueDetail: "1 unit dented" }));
    expect(calls(clientQuery, /INSERT INTO app\.receipt_discrepancies/)[0]).toEqual([ID.grLine, "1", "dented"]);
    expect(calls(clientQuery, /INSERT INTO app\.issue_reports/)[0]).toEqual(["Dented box", "1 unit dented", ID.po, ID.cr, ID.gr, "1", manager.id]);
  });

  it.each([
    ["employee role", () => createGoodsReceipt(employee, countBody()), forbidden],
    ["branch the actor does not belong to", () => createGoodsReceipt(otherBranch, countBody()), { status: 403, code: "FORBIDDEN_BRANCH" }],
    ["no lines", () => createGoodsReceipt(manager, countBody({ lines: [] })), badRequest],
    ["all-zero line", () => createGoodsReceipt(manager, countBody({ lines: [{ purchaseOrderLineId: ID.poLine, goodQuantity: 0 }] })), badRequest],
    ["same PO line twice", () => createGoodsReceipt(manager, countBody({ lines: [{ purchaseOrderLineId: ID.poLine, goodQuantity: 1 }, { purchaseOrderLineId: ID.poLine, goodQuantity: 1 }] })), badRequest],
    ["line from another PO", () => createGoodsReceipt(manager, countBody({ lines: [{ purchaseOrderLineId: 999, goodQuantity: 1 }] })), badRequest],
    ["serials on a non-serial product", () => createGoodsReceipt(manager, countBody({ lines: [{ purchaseOrderLineId: ID.poLine, goodQuantity: 1, serialNumbers: ["A"] }] })), badRequest],
  ])("rejects: %s", async (_name, run, expected) => {
    await expect(run()).rejects.toMatchObject(expected);
    expect(calls(clientQuery, /INSERT INTO app\.goods_receipts\(/)).toHaveLength(0);
  });

  it("rejects counting before delivery is confirmed (409) and a warehouse outside the branch (400)", async () => {
    st.confirmed = false;
    await expect(createGoodsReceipt(manager, countBody())).rejects.toMatchObject({ status: 409, code: "DELIVERY_NOT_CONFIRMED" });
    st.confirmed = true;
    overrides = [[/FROM app\.warehouses WHERE id/, () => r()]];
    await expect(createGoodsReceipt(manager, countBody())).rejects.toMatchObject(badRequest);
  });

  it("serial-tracked product needs one unique serial per good unit", async () => {
    st.serialTracked = true;
    const line = (serialNumbers: string[]) => countBody({ lines: [{ purchaseOrderLineId: ID.poLine, goodQuantity: 2, serialNumbers }] });
    await expect(createGoodsReceipt(manager, line(["A"]))).rejects.toMatchObject(badRequest);
    await expect(createGoodsReceipt(manager, line(["A", "A"]))).rejects.toMatchObject(badRequest);
    await expect(createGoodsReceipt(manager, line(["A", "B"]))).resolves.toMatchObject({ id: ID.gr });
  });
});

describe("4b. postGoodsReceipt", () => {
  it("posts one ledger line per counted product and marks the receipt posted", async () => {
    const out = await postGoodsReceipt(manager, ID.gr, KEY);
    expect(out.inventoryDocumentId).toBe(ID.doc);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), { documentId: ID.doc, warehouseId: ID.warehouse, productId: ID.product, quantity: "3", unitCost: "10", serialNumbers: [] });
    expect(calls(clientQuery, /UPDATE app\.goods_receipts SET posted_at/)).toEqual([[manager.id, ID.gr]]);
    expect(st.keys.get(KEY)).toEqual({ operation: `POST_GOODS_RECEIPT:${ID.gr}`, result_entity_id: ID.doc });
  });

  it("skips zero-good lines and registers serials for serial-tracked lines", async () => {
    st.grLines = [
      { ...st.grLines[0], id: 62, good_quantity: "0" },
      { ...st.grLines[0], id: 63, product_id: 10, good_quantity: "2", serial_numbers: ["S1", "S2"] },
    ];
    await postGoodsReceipt(manager, ID.gr, KEY);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ productId: 10, serialNumbers: ["S1", "S2"] }));
    expect(calls(clientQuery, /INSERT INTO app\.product_serials/)).toEqual([[10, "S1", ID.warehouse], [10, "S2", ID.warehouse]]);
  });

  it("quantity beyond the PO -> 409 PO_QUANTITY_EXCEEDED, nothing posted", async () => {
    st.exceeded = true;
    await expect(postGoodsReceipt(manager, ID.gr, KEY)).rejects.toMatchObject({ status: 409, code: "PO_QUANTITY_EXCEEDED" });
    expect(postInventoryLine).not.toHaveBeenCalled();
    expect(calls(clientQuery, /INSERT INTO app\.inventory_documents/)).toHaveLength(0);
    expect(st.keys.size).toBe(0);
  });

  it("same idempotency key twice -> same document, no double ledger lines", async () => {
    const first = await postGoodsReceipt(manager, ID.gr, KEY);
    const second = await postGoodsReceipt(manager, ID.gr, KEY);
    expect(second.inventoryDocumentId).toBe(first.inventoryDocumentId);
    expect(postInventoryLine).toHaveBeenCalledTimes(1);
    expect(calls(clientQuery, /INSERT INTO app\.inventory_documents/)).toHaveLength(1);
    expect(calls(clientQuery, /UPDATE app\.goods_receipts SET posted_at/)).toHaveLength(1);
  });

  it("an already-posted receipt with a new key returns the existing document without re-posting", async () => {
    st.posted = true;
    const out = await postGoodsReceipt(manager, ID.gr, "another-key-1");
    expect(out.inventoryDocumentId).toBe(ID.doc);
    expect(postInventoryLine).not.toHaveBeenCalled();
    expect(st.keys.size).toBe(0);
  });

  it("a key already used for another receipt -> 409 IDEMPOTENCY_CONFLICT", async () => {
    st.keys.set(KEY, { operation: "POST_GOODS_RECEIPT:999", result_entity_id: 5 });
    await expect(postGoodsReceipt(manager, ID.gr, KEY)).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_CONFLICT" });
    expect(postInventoryLine).not.toHaveBeenCalled();
  });

  it("closed PO -> 409 PO_CLOSED; unknown receipt -> 404; malformed key -> 400", async () => {
    st.po.closed_at = new Date();
    await expect(postGoodsReceipt(manager, ID.gr, KEY)).rejects.toMatchObject({ status: 409, code: "PO_CLOSED" });
    overrides = [[/FOR UPDATE OF gr/, () => r()]];
    await expect(postGoodsReceipt(manager, ID.gr, KEY)).rejects.toMatchObject({ status: 404 });
    await expect(postGoodsReceipt(manager, ID.gr, "short")).rejects.toMatchObject(badRequest);
    expect(postInventoryLine).not.toHaveBeenCalled();
  });

  it("EMPLOYEE -> 403 FORBIDDEN; COUNTER_STAFF is allowed; other branch -> 403 FORBIDDEN_BRANCH", async () => {
    await expect(postGoodsReceipt(employee, ID.gr, KEY)).rejects.toMatchObject(forbidden);
    await expect(postGoodsReceipt(otherBranch, ID.gr, KEY)).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_BRANCH" });
    expect(clientQuery).toHaveBeenCalledTimes(1); // only the receipt lookup ran for the branch check
    expect(postInventoryLine).not.toHaveBeenCalled();
    await expect(postGoodsReceipt(counter, ID.gr, KEY)).resolves.toMatchObject({ inventoryDocumentId: ID.doc });
  });

  it("ADMIN/CEO bypass the branch membership check", async () => {
    await expect(postGoodsReceipt(mk("ADMIN", []), ID.gr, KEY)).resolves.toMatchObject({ inventoryDocumentId: ID.doc });
  });
});

describe("full chain: PO -> supplier receipt -> carrier receipt -> goods receipt -> posted", () => {
  it("passes ids from each step to the next", async () => {
    st.confirmed = false;

    const po = (await createPurchaseOrder(manager, poBody())) as unknown as { id: number };
    const sr = (await createSupplierReceipt(manager, supplierBody({ purchaseOrderId: po.id, lines: [{ purchaseOrderLineId: ID.poLine, quantity: 5 }] }))) as unknown as { id: number };
    expect(calls(clientQuery, /INSERT INTO app\.supplier_receipts/)[0]?.[0]).toBe(po.id);
    expect(calls(clientQuery, /INSERT INTO app\.supplier_receipt_lines/)[0]?.[0]).toBe(sr.id);

    const cr = (await createCarrierReceipt(manager, carrierBody({ purchaseOrderCode: "PO-0001" }))) as unknown as { id: number };
    expect(calls(clientQuery, /INSERT INTO app\.carrier_receipts/)[0]?.[0]).toBe(po.id);

    const dc = await confirmDelivery(manager, cr.id, deliveryBody());
    expect(calls(clientQuery, /INSERT INTO app\.delivery_confirmations/)[0]?.[0]).toBe(cr.id);
    expect(dc).toMatchObject({ id: ID.dc });

    const gr = (await createGoodsReceipt(manager, countBody({ carrierReceiptId: cr.id }))) as unknown as { id: number };
    expect(calls(poolQuery, /FROM app\.carrier_receipts cr JOIN app\.delivery_confirmations dc/)[0]).toEqual([cr.id]);
    expect(calls(clientQuery, /INSERT INTO app\.goods_receipts\(/)[0]?.[0]).toBe(cr.id);

    const posted = await postGoodsReceipt(manager, gr.id, KEY);
    expect(calls(clientQuery, /FOR UPDATE OF gr/)[0]).toEqual([gr.id]);
    expect(calls(clientQuery, /INSERT INTO app\.inventory_documents/)[0]).toEqual([ID.warehouse, gr.id, manager.id]);
    expect(postInventoryLine).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ documentId: posted.inventoryDocumentId, productId: ID.product, quantity: "3" }));
    expect(posted.goodsReceipt).toMatchObject({ id: gr.id });
  });
});
