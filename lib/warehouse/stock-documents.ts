import "server-only";

import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { timedPoolQuery } from "@/lib/core/http/request-timing";
import { withRetryableTransaction, withTransaction } from "@/lib/core/db/transaction";
import {
  ApiError,
  NotFoundError,
  ValidationError,
} from "@/lib/core/http/errors";
import { stockManagers } from "@/lib/contracts/warehouse-policy";
import {
  audit,
  id,
  idempotencyKey,
  optionalText,
  quantity,
  requireBranch,
  requireRole,
  type Actor,
} from "@/lib/warehouse/core";
import { postInventoryLine } from "@/lib/warehouse/ledger";

type Kind = "ISSUE" | "ADJUSTMENT" | "TRANSFER";
type Line = { productId: number; delta: string; serialNumbers: string[] };
function parseLines(kind: Kind, raw: unknown): Line[] {
  if (!Array.isArray(raw) || !raw.length)
    throw new ValidationError({ lines: "Enter at least one product." });
  const lines = raw.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new ValidationError({ lines: "Each line must be an object." });
    const row = item as Record<string, unknown>;
    let delta: string;
    if (kind === "ADJUSTMENT") {
      const value = String(row.quantityDelta ?? "");
      if (!/^-?\d{1,15}(?:\.\d{1,3})?$/.test(value) || Number(value) === 0)
        throw new ValidationError({
          quantityDelta: "Use a nonzero quantity with at most three decimals.",
        });
      delta = value;
    } else delta = `-${quantity(row.quantity, "quantity")}`;
    if (
      row.serialNumbers != null &&
      (!Array.isArray(row.serialNumbers) ||
        row.serialNumbers.some(
          (serial) => typeof serial !== "string" || !serial.trim(),
        ))
    )
      throw new ValidationError({ serialNumbers: "Use an array of serials." });
    return {
      productId: id(row.productId, "productId"),
      delta,
      serialNumbers: ((row.serialNumbers as string[] | undefined) ?? []).map(
        (serial) => serial.trim(),
      ),
    };
  });
  if (new Set(lines.map((line) => line.productId)).size !== lines.length)
    throw new ValidationError({ lines: "Use one line per product." });
  return lines;
}
// Takes serials out of warehouseId (ISSUED, no warehouse). A sent transfer keeps them in this state until received.
export async function issueSerials(
  client: PoolClient,
  productId: number,
  serialNumbers: string[],
  warehouseId: number,
) {
  for (const serial of serialNumbers) {
    const moved = await client.query(
      `UPDATE app.product_serials SET warehouse_id=NULL,status='ISSUED' WHERE product_id=$1 AND serial_no=$2 AND warehouse_id=$3 AND status='AVAILABLE' RETURNING id`,
      [productId, serial, warehouseId],
    );
    if (!moved.rowCount)
      throw new ApiError(
        409,
        "SERIAL_NOT_AVAILABLE",
        `Serial ${serial} is unavailable in this warehouse.`,
      );
  }
}

export async function postStockDocument(
  actor: Actor,
  body: Record<string, unknown>,
  key: string,
) {
  requireRole(actor, stockManagers);
  idempotencyKey(key);
  const kind = body.kind;
  if (kind !== "ISSUE" && kind !== "ADJUSTMENT" && kind !== "TRANSFER")
    throw new ValidationError({
      kind: "Choose ISSUE, ADJUSTMENT or TRANSFER.",
    });
  const warehouseId = id(body.warehouseId, "warehouseId");
  const destinationId =
    kind === "TRANSFER"
      ? id(body.destinationWarehouseId, "destinationWarehouseId")
      : null;
  if (destinationId === warehouseId)
    throw new ValidationError({
      destinationWarehouseId: "Choose another warehouse.",
    });
  const reason = optionalText(body.reason, "reason", 2000);
  if (!reason)
    throw new ValidationError({ reason: "Enter the reason for the movement." });
  const lines = parseLines(kind, body.lines);
  const warehouses = await timedPoolQuery<{ id: number; branch_id: number }>(
    `SELECT id,branch_id FROM app.warehouses WHERE id=ANY($1::integer[]) AND active`,
    [[warehouseId, ...(destinationId ? [destinationId] : [])]],
  );
  if (warehouses.rowCount !== (destinationId ? 2 : 1))
    throw new ValidationError({ warehouseId: "Choose active warehouses." });
  for (const warehouse of warehouses.rows)
    requireBranch(actor, warehouse.branch_id);
  const products = await timedPoolQuery<{ id: number; serial_tracked: boolean }>(
    `SELECT id,serial_tracked FROM app.products WHERE id=ANY($1::integer[]) AND active`,
    [lines.map((line) => line.productId)],
  );
  if (products.rowCount !== lines.length)
    throw new ValidationError({
      lines: "One or more products are inactive or missing.",
    });
  const tracked = new Map(
    products.rows.map((product) => [product.id, product.serial_tracked]),
  );
  for (const line of lines) {
    if (tracked.get(line.productId)) {
      if (
        !Number.isInteger(Math.abs(Number(line.delta))) ||
        line.serialNumbers.length !== Math.abs(Number(line.delta)) ||
        new Set(line.serialNumbers).size !== line.serialNumbers.length
      )
        throw new ValidationError({
          serialNumbers: "Provide one unique serial per item.",
        });
    } else if (line.serialNumbers.length)
      throw new ValidationError({
        serialNumbers: "This product does not track serials.",
      });
  }
  const hash = createHash("sha256")
    .update(JSON.stringify({ kind, warehouseId, destinationId, reason, lines }))
    .digest("hex");
  // Lock balances in (product, warehouse) order so concurrent postings and transfers cannot deadlock.
  const orderedLines = [...lines].sort((a, b) => a.productId - b.productId);
  return withRetryableTransaction(async (client) => {
    const prior = await client.query<{
      result_entity_id: number;
      request_hash: string;
    }>(
      `SELECT result_entity_id,request_hash FROM app.idempotency_keys WHERE key=$1 FOR UPDATE`,
      [key],
    );
    if (prior.rowCount) {
      if (prior.rows[0].request_hash !== hash)
        throw new ApiError(
          409,
          "IDEMPOTENCY_CONFLICT",
          "This key was used with different data.",
        );
      return {
        inventoryDocumentId: prior.rows[0].result_entity_id,
        repeated: true,
      };
    }
    const document = await client.query<{ id: number }>(
      `INSERT INTO app.inventory_documents(kind,warehouse_id,reason,posted_by_id) VALUES ($1,$2,$3,$4) RETURNING id`,
      [kind, warehouseId, reason, actor.id],
    );
    const sourceDocId = document.rows[0].id;
    let destinationDocId: number | null = null;
    if (destinationId) {
      const paired = await client.query<{ id: number }>(
        `INSERT INTO app.inventory_documents(kind,warehouse_id,reason,posted_by_id,transfer_pair_id) VALUES ('TRANSFER',$1,$2,$3,$4) RETURNING id`,
        [destinationId, reason, actor.id, sourceDocId],
      );
      destinationDocId = paired.rows[0].id;
      await client.query(
        `UPDATE app.inventory_documents SET transfer_pair_id=$1 WHERE id=$2`,
        [destinationDocId, sourceDocId],
      );
    }
    // A transfer debits only the source; the paired destination document stays empty until receiveTransfer.
    for (const line of orderedLines) {
      await postInventoryLine(client, { documentId: sourceDocId, warehouseId, productId: line.productId, quantity: line.delta, serialNumbers: line.serialNumbers });
      if (!tracked.get(line.productId)) continue;
      if (Number(line.delta) < 0) {
        await issueSerials(client, line.productId, line.serialNumbers, warehouseId);
      } else {
        for (const serial of line.serialNumbers)
          await client.query(
            `INSERT INTO app.product_serials(product_id,serial_no,warehouse_id,received_at) VALUES ($1,$2,$3,now())`,
            [line.productId, serial, warehouseId],
          );
      }
    }
    await client.query(
      `INSERT INTO app.idempotency_keys(key,actor_user_id,operation,request_hash,result_entity_id) VALUES ($1,$2,$3,$4,$5)`,
      [key, actor.id, `STOCK_${kind}`, hash, sourceDocId],
    );
    await audit(
      client,
      actor,
      "STOCK_DOCUMENT_POSTED",
      "inventory_documents",
      sourceDocId,
      { kind, warehouseId, destinationId, lines },
    );
    return {
      inventoryDocumentId: sourceDocId,
      destinationDocumentId: destinationDocId,
      repeated: false,
    };
  });
}

export async function reverseStockDocument(
  actor: Actor,
  documentId: number,
  reasonValue: unknown,
) {
  requireRole(actor, stockManagers);
  const reason = optionalText(reasonValue, "reason", 2000);
  if (!reason)
    throw new ValidationError({ reason: "Enter a reversal reason." });
  const original = await timedPoolQuery<{
    id: number;
    kind: string;
    warehouse_id: number;
    transfer_pair_id: number | null;
    branch_id: number;
  }>(
    `SELECT doc.*,w.branch_id FROM app.inventory_documents doc JOIN app.warehouses w ON w.id=doc.warehouse_id WHERE doc.id=$1`,
    [documentId],
  );
  if (!original.rowCount) throw new NotFoundError("Inventory document");
  requireBranch(actor, original.rows[0].branch_id);
  if (original.rows[0].kind === "REVERSAL")
    throw new ApiError(
      409,
      "ALREADY_REVERSAL",
      "A reversal cannot be reversed directly.",
    );
  // Sale stock is returned only by cancelling the bill, so the sale and stock stay consistent.
  if (original.rows[0].kind === "SALE")
    throw new ApiError(
      409,
      "SALE_DOCUMENT",
      "Cancel the sales bill instead of reversing its stock document.",
    );
  return withTransaction(async (client) => ({
    reversalDocumentIds: await reverseDocumentInTx(
      client,
      actor,
      documentId,
      original.rows[0],
      reason,
    ),
  }));
}

// In-transaction reversal of a document (and its transfer pair). Callers check access first.
export async function reverseDocumentInTx(
  client: PoolClient,
  actor: Actor,
  documentId: number,
  original: { kind: string; warehouse_id: number; transfer_pair_id: number | null },
  reason: string,
) {
  let originalIds = original.transfer_pair_id
    ? [documentId, original.transfer_pair_id]
    : [documentId];
  const locked = await client.query<{
    id: number;
    warehouse_id: number;
    kind: string;
    received_at: Date | null;
  }>(
    `SELECT id,warehouse_id,kind,received_at FROM app.inventory_documents WHERE id=ANY($1::integer[]) ORDER BY id FOR UPDATE`,
    [originalIds],
  );
  if (locked.rowCount !== originalIds.length)
    throw new NotFoundError("Transfer pair");
  // Destination = higher id of the pair. Not yet received: only the source was debited, so only it is reversed.
  const inTransit =
    original.kind === "TRANSFER" &&
    originalIds.length === 2 &&
    locked.rows[1].received_at == null;
  const originals = inTransit ? { ...locked, rows: [locked.rows[0]] } : locked;
  if (inTransit) originalIds = [locked.rows[0].id];
  for (const doc of originals.rows) {
    const warehouse = await client.query<{ branch_id: number }>(
      `SELECT branch_id FROM app.warehouses WHERE id=$1`,
      [doc.warehouse_id],
    );
    requireBranch(actor, warehouse.rows[0].branch_id);
    const existing = await client.query(
      `SELECT id FROM app.inventory_documents WHERE reverses_document_id=$1`,
      [doc.id],
    );
    if (existing.rowCount)
      throw new ApiError(
        409,
        "ALREADY_REVERSED",
        "This document was already reversed.",
      );
  }
  const reverseIds: number[] = [];
  for (const doc of originals.rows) {
    const reversal = await client.query<{ id: number }>(
      `INSERT INTO app.inventory_documents(kind,warehouse_id,reverses_document_id,reason,posted_by_id) VALUES ('REVERSAL',$1,$2,$3,$4) RETURNING id`,
      [doc.warehouse_id, doc.id, reason, actor.id],
    );
    const reverseId = reversal.rows[0].id;
    reverseIds.push(reverseId);
    const lines = await client.query<{
      product_id: number;
      quantity: string;
      serial_numbers: string[];
    }>(
      `SELECT product_id,quantity,serial_numbers FROM app.inventory_document_lines WHERE document_id=$1`,
      [doc.id],
    );
    for (const line of lines.rows) {
      await postInventoryLine(client, {
        documentId: reverseId,
        warehouseId: doc.warehouse_id,
        productId: line.product_id,
        quantity: line.quantity.startsWith("-")
          ? line.quantity.slice(1)
          : `-${line.quantity}`,
        serialNumbers: line.serial_numbers,
      });
    }
    await audit(
      client,
      actor,
      "STOCK_DOCUMENT_REVERSED",
      "inventory_documents",
      reverseId,
      { reversesDocumentId: doc.id, reason },
    );
  }
  if (reverseIds.length === 2) {
    await client.query(
      `UPDATE app.inventory_documents SET transfer_pair_id=$1 WHERE id=$2`,
      [reverseIds[1], reverseIds[0]],
    );
    await client.query(
      `UPDATE app.inventory_documents SET transfer_pair_id=$1 WHERE id=$2`,
      [reverseIds[0], reverseIds[1]],
    );
  }
  // Serial records are updated after all balance movements succeed.
  if (original.kind === "TRANSFER") {
    const transferLines = await client.query<{
      warehouse_id: number;
      product_id: number;
      quantity: string;
      serial_numbers: string[];
    }>(
      `
      SELECT doc.warehouse_id,dl.product_id,dl.quantity,dl.serial_numbers
      FROM app.inventory_document_lines dl JOIN app.inventory_documents doc ON doc.id=dl.document_id
      WHERE doc.id=ANY($1::integer[])`,
      [originalIds],
    );
    for (const line of transferLines.rows.filter((item) =>
      item.quantity.startsWith("-"),
    )) {
      const destination = inTransit
        ? null
        : transferLines.rows.find(
            (item) =>
              item.product_id === line.product_id &&
              !item.quantity.startsWith("-"),
          );
      if (!inTransit && !destination)
        throw new ApiError(
          409,
          "TRANSFER_INCOMPLETE",
          "Transfer pair is incomplete.",
        );
      for (const serial of line.serial_numbers) {
        // In transit the serial has no warehouse (ISSUED); after receive it is AVAILABLE in the destination.
        const changed = destination
          ? await client.query(
              `UPDATE app.product_serials SET warehouse_id=$1 WHERE product_id=$2 AND serial_no=$3 AND warehouse_id=$4 AND status='AVAILABLE' RETURNING id`,
              [line.warehouse_id, line.product_id, serial, destination.warehouse_id],
            )
          : await client.query(
              `UPDATE app.product_serials SET warehouse_id=$1,status='AVAILABLE' WHERE product_id=$2 AND serial_no=$3 AND warehouse_id IS NULL AND status='ISSUED' RETURNING id`,
              [line.warehouse_id, line.product_id, serial],
            );
        if (!changed.rowCount)
          throw new ApiError(
            409,
            "SERIAL_NOT_AVAILABLE",
            `Serial ${serial} cannot be reversed.`,
          );
      }
    }
  } else {
    const serials = await client.query<{
      product_id: number;
      quantity: string;
      serial_numbers: string[];
    }>(
      `SELECT product_id,quantity,serial_numbers FROM app.inventory_document_lines WHERE document_id=$1`,
      [documentId],
    );
    for (const line of serials.rows)
      for (const serial of line.serial_numbers) {
        const positive = !line.quantity.startsWith("-");
        const changed = positive
          ? await client.query(
              `UPDATE app.product_serials SET warehouse_id=NULL,status='REVERSED' WHERE product_id=$1 AND serial_no=$2 AND warehouse_id=$3 AND status='AVAILABLE' RETURNING id`,
              [line.product_id, serial, original.warehouse_id],
            )
          : await client.query(
              `UPDATE app.product_serials SET warehouse_id=$1,status='AVAILABLE' WHERE product_id=$2 AND serial_no=$3 AND status='ISSUED' RETURNING id`,
              [original.warehouse_id, line.product_id, serial],
            );
        if (!changed.rowCount)
          throw new ApiError(
            409,
            "SERIAL_NOT_AVAILABLE",
            `Serial ${serial} cannot be reversed.`,
          );
      }
  }
  if (original.kind === "GOODS_RECEIPT") {
    await client.query(
      `UPDATE app.goods_receipts SET reversed_at=now(),reversed_by_id=$1 WHERE id=(SELECT goods_receipt_id FROM app.inventory_documents WHERE id=$2)`,
      [actor.id, documentId],
    );
  }
  return reverseIds;
}

// Destination side confirms arrival: credits the destination for the whole document, exactly once.
export async function receiveTransfer(actor: Actor, documentId: number) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  return withRetryableTransaction(async (client) => {
    const found = await client.query<{ transfer_pair_id: number | null }>(
      `SELECT transfer_pair_id FROM app.inventory_documents WHERE id=$1 AND kind='TRANSFER'`,
      [documentId],
    );
    const pairId = found.rows[0]?.transfer_pair_id;
    if (!pairId) throw new NotFoundError("Transfer");
    // Same lock order as reversal (ascending id): source first, destination second.
    const docs = await client.query<{
      id: number;
      warehouse_id: number;
      branch_id: number;
      received_at: Date | null;
    }>(
      `SELECT d.id,d.warehouse_id,w.branch_id,d.received_at FROM app.inventory_documents d
       JOIN app.warehouses w ON w.id=d.warehouse_id
       WHERE d.id=ANY($1::integer[]) ORDER BY d.id FOR UPDATE OF d`,
      [[documentId, pairId]],
    );
    if (docs.rowCount !== 2) throw new NotFoundError("Transfer pair");
    const [source, destination] = docs.rows;
    requireBranch(actor, destination.branch_id);
    const reversed = await client.query(
      `SELECT 1 FROM app.inventory_documents WHERE kind='REVERSAL' AND reverses_document_id=ANY($1::integer[])`,
      [[source.id, destination.id]],
    );
    if (reversed.rowCount)
      throw new ApiError(409, "TRANSFER_REVERSED", "This transfer was reversed.");
    if (destination.received_at)
      throw new ApiError(409, "ALREADY_RECEIVED", "This transfer was already received.");
    const lines = await client.query<{
      product_id: number;
      quantity: string;
      serial_numbers: string[];
    }>(
      `SELECT product_id,quantity,serial_numbers FROM app.inventory_document_lines WHERE document_id=$1 ORDER BY product_id`,
      [source.id],
    );
    for (const line of lines.rows) {
      await postInventoryLine(client, {
        documentId: destination.id,
        warehouseId: destination.warehouse_id,
        productId: line.product_id,
        quantity: line.quantity.replace(/^-/, ""),
        serialNumbers: line.serial_numbers,
      });
      for (const serial of line.serial_numbers) {
        const moved = await client.query(
          `UPDATE app.product_serials SET warehouse_id=$1,status='AVAILABLE' WHERE product_id=$2 AND serial_no=$3 AND warehouse_id IS NULL AND status='ISSUED' RETURNING id`,
          [destination.warehouse_id, line.product_id, serial],
        );
        if (!moved.rowCount)
          throw new ApiError(
            409,
            "SERIAL_NOT_AVAILABLE",
            `Serial ${serial} cannot be received.`,
          );
      }
    }
    await client.query(
      `UPDATE app.inventory_documents SET received_at=now(),received_by_id=$1 WHERE id=$2`,
      [actor.id, destination.id],
    );
    await audit(
      client,
      actor,
      "STOCK_TRANSFER_RECEIVED",
      "inventory_documents",
      source.id,
      { sourceDocumentId: source.id, destinationDocumentId: destination.id, warehouseId: destination.warehouse_id },
    );
    return { inventoryDocumentId: source.id, destinationDocumentId: destination.id };
  });
}
