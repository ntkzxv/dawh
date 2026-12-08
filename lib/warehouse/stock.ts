import "server-only";

import { timedPoolQuery } from "@/lib/core/http/request-timing";
import { ValidationError } from "@/lib/core/http/errors";
import { date, id, requireRole, type Actor } from "@/lib/warehouse/core";
import { pageResult, parsePage } from "@/lib/warehouse/pagination";
import { isGlobalRole } from "@/lib/contracts/warehouse-policy";

function balanceFilters(actor: Actor, search?: URLSearchParams) {
  const branchId = search?.get("branchId")
    ? id(search.get("branchId"), "branchId")
    : null;
  const warehouseId = search?.get("warehouseId")
    ? id(search.get("warehouseId"), "warehouseId")
    : null;
  const productId = search?.get("productId")
    ? id(search.get("productId"), "productId")
    : null;
  return [
    isGlobalRole(actor.role),
    actor.branchIds,
    branchId,
    warehouseId,
    productId,
  ];
}

const balanceSelect = `SELECT sb.warehouse_id,sb.product_id,sb.quantity::text AS quantity,sb.updated_at,w.branch_id,w.name AS warehouse_name,b.name AS branch_name,p.sku,p.name AS product_name,u.code AS unit_code
  FROM app.stock_balances sb JOIN app.warehouses w ON w.id=sb.warehouse_id JOIN app.branches b ON b.id=w.branch_id
  JOIN app.products p ON p.id=sb.product_id JOIN app.units u ON u.id=p.unit_id
  WHERE ($1::boolean OR w.branch_id=ANY($2::integer[])) AND ($3::integer IS NULL OR w.branch_id=$3)
    AND ($4::integer IS NULL OR sb.warehouse_id=$4) AND ($5::integer IS NULL OR sb.product_id=$5)`;

export async function listBalances(actor: Actor, search?: URLSearchParams) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const result = await timedPoolQuery(
    `${balanceSelect} ORDER BY b.name,p.sku,sb.warehouse_id,sb.product_id LIMIT 1000`,
    balanceFilters(actor, search),
  );
  return result.rows;
}
export async function listBalancesPage(actor: Actor, search: URLSearchParams) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const { page, limit, offset } = parsePage(search);
  const filters = balanceFilters(actor, search);
  const [count, pageRows] = await Promise.all([
    timedPoolQuery<{ total: number }>(
      `SELECT COUNT(*)::integer AS total FROM (${balanceSelect}) x`,
      filters,
    ),
    timedPoolQuery<{ items: Record<string, unknown>[] }>(
      `SELECT COALESCE(jsonb_agg(to_jsonb(rows) ORDER BY rows.branch_name,rows.sku,rows.warehouse_id,rows.product_id),'[]'::jsonb) AS items
      FROM (${balanceSelect} ORDER BY b.name,p.sku,sb.warehouse_id,sb.product_id LIMIT $6 OFFSET $7) rows`,
      [...filters, limit, offset],
    ),
  ]);
  return pageResult(pageRows.rows[0].items, count.rows[0].total, page, limit);
}

function ledgerFilters(actor: Actor, search?: URLSearchParams) {
  const warehouseId = search?.get("warehouseId")
    ? id(search.get("warehouseId"), "warehouseId")
    : null;
  const productId = search?.get("productId")
    ? id(search.get("productId"), "productId")
    : null;
  const from = search?.get("from") ? date(search.get("from"), "from") : null;
  const to = search?.get("to") ? date(search.get("to"), "to") : null;
  const kind = search?.get("kind") || null;
  if (kind && !["GOODS_RECEIPT", "ISSUE", "TRANSFER", "ADJUSTMENT", "REVERSAL", "SALE"].includes(kind))
    throw new ValidationError({ kind: "Invalid movement type." });
  const operatorId = search?.get("operatorId")
    ? id(search.get("operatorId"), "operatorId")
    : null;
  const query = search?.get("q")?.trim().slice(0, 100) || null;
  return [
    isGlobalRole(actor.role),
    actor.branchIds,
    warehouseId,
    productId,
    from,
    to,
    kind,
    operatorId,
    query ? `%${query}%` : null,
  ];
}

const ledgerSelect = `SELECT sm.id,sm.product_id,sm.warehouse_id,sm.quantity_delta::text AS quantity_delta,sm.occurred_at,
  doc.id AS document_id,doc.record_no,doc.kind,doc.goods_receipt_id,doc.reason,doc.posted_by_id AS operator_id,
  operator_user.name AS operator_name,w.branch_id,w.name AS warehouse_name,p.sku,p.name AS product_name
  FROM app.stock_movements sm JOIN app.inventory_document_lines dl ON dl.id=sm.document_line_id
  JOIN app.inventory_documents doc ON doc.id=dl.document_id JOIN app.warehouses w ON w.id=sm.warehouse_id
  JOIN app.products p ON p.id=sm.product_id
  LEFT JOIN app.app_users posted_user ON posted_user.id=doc.posted_by_id
  LEFT JOIN public."user" operator_user ON operator_user.id=posted_user.auth_user_id
  WHERE ($1::boolean OR w.branch_id=ANY($2::integer[])) AND ($3::integer IS NULL OR sm.warehouse_id=$3)
    AND ($4::integer IS NULL OR sm.product_id=$4) AND ($5::date IS NULL OR sm.occurred_at >= $5::date)
    AND ($6::date IS NULL OR sm.occurred_at < $6::date+interval '1 day')
    AND ($7::text IS NULL OR doc.kind=$7) AND ($8::integer IS NULL OR doc.posted_by_id=$8)
    AND ($9::text IS NULL OR doc.record_no ILIKE $9 OR p.sku ILIKE $9 OR p.name ILIKE $9
      OR w.name ILIKE $9 OR COALESCE(operator_user.name,'') ILIKE $9)`;
export async function listLedger(actor: Actor, search?: URLSearchParams) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const result = await timedPoolQuery(
    `${ledgerSelect} ORDER BY sm.id DESC LIMIT 1000`,
    ledgerFilters(actor, search),
  );
  return result.rows;
}
export async function listLedgerPage(actor: Actor, search: URLSearchParams) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const { page, limit, offset } = parsePage(search);
  const filters = ledgerFilters(actor, search);
  const [count, pageRows] = await Promise.all([
    timedPoolQuery<{ total: number }>(
      `SELECT COUNT(*)::integer AS total FROM (${ledgerSelect}) x`,
      filters,
    ),
    timedPoolQuery<{ items: Record<string, unknown>[] }>(
      `SELECT COALESCE(jsonb_agg(to_jsonb(rows) ORDER BY rows.id DESC),'[]'::jsonb) AS items
      FROM (${ledgerSelect} ORDER BY sm.id DESC LIMIT $10 OFFSET $11) rows`,
      [...filters, limit, offset],
    ),
  ]);
  return pageResult(pageRows.rows[0].items, count.rows[0].total, page, limit);
}

export async function listStockTransfersPage(
  actor: Actor,
  search: URLSearchParams,
) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const { page, limit, offset } = parsePage(search);
  const warehouseId = search.get("warehouseId")
    ? id(search.get("warehouseId"), "warehouseId")
    : null;
  const from = search.get("from") ? date(search.get("from"), "from") : null;
  const to = search.get("to") ? date(search.get("to"), "to") : null;
  const query = search.get("q")?.trim().slice(0, 100) || null;
  const params = [
    isGlobalRole(actor.role),
    actor.branchIds,
    warehouseId,
    from,
    to,
    query ? `%${query}%` : null,
  ];
  // Filtered transfer docs without the lines jsonb; lines are built only for the page.
  const docsSelect = `
    SELECT doc.id,doc.record_no,doc.posted_at,doc.reason,
      doc.posted_by_id AS operator_id,COALESCE(operator_user.name,'') AS operator_name,
      source.id AS source_warehouse_id,source.name AS source_warehouse_name,
      destination.id AS destination_warehouse_id,destination.name AS destination_warehouse_name,
      destination.branch_id AS destination_branch_id,destination_doc.received_at,
      (SELECT COUNT(*)::integer FROM app.inventory_document_lines cl WHERE cl.document_id=doc.id) AS line_count,
      CASE WHEN EXISTS (
        SELECT 1 FROM app.inventory_documents reversal
        WHERE reversal.kind='REVERSAL'
          AND reversal.reverses_document_id IN (doc.id,destination_doc.id)
      ) THEN 'REVERSED'
      WHEN destination_doc.received_at IS NULL THEN 'IN_TRANSIT'
      ELSE 'COMPLETED' END AS status
    FROM app.inventory_documents doc
    JOIN app.inventory_documents destination_doc
      ON destination_doc.id=doc.transfer_pair_id
    JOIN app.warehouses source ON source.id=doc.warehouse_id
    JOIN app.warehouses destination ON destination.id=destination_doc.warehouse_id
    LEFT JOIN app.app_users posted_user ON posted_user.id=doc.posted_by_id
    LEFT JOIN public."user" operator_user ON operator_user.id=posted_user.auth_user_id
    WHERE doc.kind='TRANSFER' AND destination_doc.kind='TRANSFER'
      AND doc.id < destination_doc.id
      AND ($1::boolean OR (source.branch_id=ANY($2::integer[]) OR destination.branch_id=ANY($2::integer[])))
      AND ($3::integer IS NULL OR source.id=$3 OR destination.id=$3)
      AND ($4::date IS NULL OR doc.posted_at >= $4::date)
      AND ($5::date IS NULL OR doc.posted_at < $5::date+interval '1 day')
      AND ($6::text IS NULL OR doc.record_no ILIKE $6 OR source.name ILIKE $6
        OR destination.name ILIKE $6 OR COALESCE(doc.reason,'') ILIKE $6
        OR COALESCE(operator_user.name,'') ILIKE $6 OR EXISTS (
          SELECT 1 FROM app.inventory_document_lines l
          JOIN app.products p ON p.id=l.product_id
          WHERE l.document_id=doc.id AND (p.sku ILIKE $6 OR p.name ILIKE $6)
        ))`;
  const [stats, pageRows] = await Promise.all([
    timedPoolQuery<{
      total: number;
      total_lines: number;
      month_total: number;
      reversed_total: number;
      in_transit_total: number;
    }>(
      `SELECT COUNT(*)::integer AS total,
        COALESCE(SUM(line_count)::integer,0) AS total_lines,
        COUNT(*) FILTER (WHERE posted_at >= date_trunc('month',now()))::integer AS month_total,
        COUNT(*) FILTER (WHERE status='REVERSED')::integer AS reversed_total,
        COUNT(*) FILTER (WHERE status='IN_TRANSIT')::integer AS in_transit_total
      FROM (${docsSelect}) d`,
      params,
    ),
    timedPoolQuery<{ items: Record<string, unknown>[] }>(
      `SELECT COALESCE(jsonb_agg(to_jsonb(rows) ORDER BY rows.posted_at DESC,rows.id DESC),'[]'::jsonb) AS items
      FROM (
        SELECT d.*, ln.lines FROM (
          SELECT * FROM (${docsSelect}) t ORDER BY t.posted_at DESC,t.id DESC LIMIT $7 OFFSET $8
        ) d
        LEFT JOIN LATERAL (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'product_id',product.id,'sku',product.sku,'product_name',product.name,
            'quantity',ABS(line.quantity)::text,'unit_code',unit.code,
            'serial_numbers',line.serial_numbers
          ) ORDER BY product.sku),'[]'::jsonb) AS lines
          FROM app.inventory_document_lines line
          JOIN app.products product ON product.id=line.product_id
          LEFT JOIN app.units unit ON unit.id=product.unit_id
          WHERE line.document_id=d.id
        ) ln ON true
      ) rows`,
      [...params, limit, offset],
    ),
  ]);
  const row = stats.rows[0];
  return {
    ...pageResult(pageRows.rows[0].items, row.total, page, limit),
    summary: {
      total: row.total,
      totalLines: row.total_lines,
      monthTotal: row.month_total,
      reversedTotal: row.reversed_total,
      inTransitTotal: row.in_transit_total,
    },
  };
}

export async function listAudit(
  actor: Actor,
  filters: {
    actions: readonly string[];
    action?: string;
    entityType?: string;
    entityIdSearch?: number;
    actorQuery?: string;
    from?: string;
    to?: string;
    sort?: "date_desc" | "date_asc" | "name_asc" | "name_desc";
    page: number;
    limit: number;
  },
) {
  requireRole(actor, ["ADMIN", "CEO"]);
  const values: unknown[] = [filters.actions];
  const where = ["a.action = ANY($1::text[])"];
  if (filters.action) {
    values.push(filters.action);
    where.push(`a.action = $${values.length}`);
  }
  if (filters.entityType) {
    values.push(filters.entityType);
    where.push(`a.entity_type = $${values.length}`);
  }
  if (filters.actorQuery) {
    values.push(`%${filters.actorQuery}%`);
    const actorParameter = `$${values.length}`;
    if (filters.entityIdSearch) {
      values.push(filters.entityIdSearch);
      where.push(`(u.name ILIKE ${actorParameter} OR u.email ILIKE ${actorParameter} OR a.entity_id = $${values.length})`);
    } else {
      where.push(`(u.name ILIKE ${actorParameter} OR u.email ILIKE ${actorParameter})`);
    }
  }
  if (filters.from) {
    values.push(filters.from);
    where.push(`a.created_at >= ($${values.length}::date::timestamp AT TIME ZONE 'Asia/Bangkok')`);
  }
  if (filters.to) {
    values.push(filters.to);
    where.push(`a.created_at < (($${values.length}::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Bangkok')`);
  }
  const filterSql = where.join(" AND ");
  const countPromise = timedPoolQuery<{ total: string }>(
    `SELECT count(*)::text AS total FROM app.audit_events a LEFT JOIN app.app_users actor ON actor.id=a.actor_user_id LEFT JOIN public."user" u ON u.id=actor.auth_user_id WHERE ${filterSql}`,
    values,
  );
  const offset = (filters.page - 1) * filters.limit;
  const orderBy = {
    date_desc: "a.created_at DESC,a.id DESC",
    date_asc: "a.created_at ASC,a.id ASC",
    name_asc: "COALESCE(u.name,'') ASC,a.created_at DESC,a.id DESC",
    name_desc: "COALESCE(u.name,'') DESC,a.created_at DESC,a.id DESC",
  }[filters.sort ?? "date_desc"];
  const rowsPromise = timedPoolQuery(
    `SELECT a.*,u.email AS actor_email,u.name AS actor_name FROM app.audit_events a LEFT JOIN app.app_users actor ON actor.id=a.actor_user_id LEFT JOIN public."user" u ON u.id=actor.auth_user_id WHERE ${filterSql} ORDER BY ${orderBy} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, filters.limit, offset],
  );
  const [count, rows] = await Promise.all([countPromise, rowsPromise]);
  const total = Number(count.rows[0]?.total ?? 0);
  return {
    items: rows.rows,
    page: filters.page,
    limit: filters.limit,
    total,
    hasMore: offset + rows.rows.length < total,
  };
}
