import "server-only";

import { timedPoolQuery } from "@/lib/core/http/request-timing";
import { ValidationError } from "@/lib/core/http/errors";
import { requireRole, type Actor } from "@/lib/warehouse/core";
import { parsePage, pageResult } from "@/lib/warehouse/pagination";
import { isGlobalRole } from "@/lib/contracts/warehouse-policy";

export type InventoryProductRow = {
  id: number;
  sku: string;
  name: string;
  active: boolean;
  group_name: string | null;
  category_id: number | null;
  category_name: string | null;
  brand_id: number | null;
  brand_name: string | null;
  model_name: string | null;
  unit_id: number;
  unit_code: string;
  unit_name: string;
  serial_tracked: boolean;
  cost: string | null;
  sale_price: string | null;
  reorder_point: string | null;
  on_hand: string;
  warehouse_names: string | null;
  branch_stock: Array<{ branch_id: number; branch_name: string; quantity: string }>;
  status: "in_stock" | "low_stock" | "out_of_stock";
};

function optionalId(raw: string | null, field: string) {
  if (!raw || raw === "all") return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1)
    throw new ValidationError({ [field]: "Use a positive integer." });
  return value;
}

export async function listInventoryProducts(
  actor: Actor,
  search: URLSearchParams,
) {
  requireRole(actor, ["ADMIN", "CEO", "MANAGER", "COUNTER_STAFF"]);
  const { page, limit, offset } = parsePage(search);
  const categoryId = optionalId(search.get("categoryId"), "categoryId");
  const warehouseId = optionalId(search.get("warehouseId"), "warehouseId");
  const query = search.get("q")?.trim() ?? "";
  if (query.length > 100)
    throw new ValidationError({ q: "Use at most 100 characters." });
  const status = search.get("status") || null;
  if (status && !["in_stock", "low_stock", "out_of_stock"].includes(status)) {
    throw new ValidationError({ status: "Unknown stock status." });
  }
  const global = isGlobalRole(actor.role);
  const filterParams = [
    global,
    actor.branchIds,
    warehouseId,
    categoryId,
    query,
    status,
  ];
  const scopedStock = `
    WITH scoped_stock AS (
      SELECT sb.product_id, SUM(sb.quantity) AS on_hand,
        string_agg(DISTINCT w.name, ', ' ORDER BY w.name) AS warehouse_names
      FROM app.stock_balances sb
      JOIN app.warehouses w ON w.id=sb.warehouse_id
      WHERE ($1::boolean OR w.branch_id=ANY($2::integer[]))
        AND ($3::integer IS NULL OR w.id=$3)
      GROUP BY sb.product_id
    )`;
  const statusSql = `CASE WHEN COALESCE(s.on_hand,0)<=0 THEN 'out_of_stock'
          WHEN p.reorder_point IS NOT NULL AND s.on_hand<p.reorder_point THEN 'low_stock'
          ELSE 'in_stock' END`;
  const fromWhere = `
      FROM app.products p
      JOIN app.units u ON u.id=p.unit_id
      LEFT JOIN app.product_groups pg ON pg.id=p.group_id
      LEFT JOIN app.product_categories c ON c.id=p.category_id
      LEFT JOIN app.brands br ON br.id=p.brand_id
      LEFT JOIN app.product_models pm ON pm.id=p.model_id
      LEFT JOIN scoped_stock s ON s.product_id=p.id
      WHERE ($3::integer IS NULL OR s.product_id IS NOT NULL)
        AND ($4::integer IS NULL OR p.category_id=$4)
        AND ($5::text='' OR p.sku ILIKE '%'||$5||'%' OR p.name ILIKE '%'||$5||'%' OR c.name ILIKE '%'||$5||'%')
        AND ($6::text IS NULL OR ${statusSql}=$6)`;
  // Count skips branch_stock; page computes it only for the paged rows.
  const [count, pageRows] = await Promise.all([
    timedPoolQuery<{ total: number }>(
      `${scopedStock} SELECT COUNT(*)::integer AS total ${fromWhere}`,
      filterParams,
    ),
    timedPoolQuery<{ items: InventoryProductRow[] }>(
      `${scopedStock}
    SELECT COALESCE(jsonb_agg(to_jsonb(rows) ORDER BY rows.id DESC),'[]'::jsonb) AS items FROM (
      SELECT pg_page.*, bs.branch_stock FROM (
        SELECT p.id,p.sku,p.name,p.active,pg.name AS group_name,
          p.category_id,c.name AS category_name,
          p.brand_id,br.name AS brand_name,pm.name AS model_name,
          p.unit_id,u.code AS unit_code,u.name AS unit_name,p.serial_tracked,
          p.cost::text AS cost,p.sale_price::text AS sale_price,p.reorder_point::text AS reorder_point,
          COALESCE(s.on_hand,0)::text AS on_hand,s.warehouse_names,
          ${statusSql} AS status
        ${fromWhere}
        ORDER BY p.id DESC LIMIT $7 OFFSET $8
      ) pg_page
      LEFT JOIN LATERAL (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'branch_id',x.branch_id,'branch_name',x.branch_name,'quantity',x.quantity
        ) ORDER BY x.branch_name),'[]'::jsonb) AS branch_stock
        FROM (
          SELECT b.id AS branch_id,b.name AS branch_name,SUM(sb.quantity)::text AS quantity
          FROM app.stock_balances sb
          JOIN app.warehouses w ON w.id=sb.warehouse_id
          JOIN app.branches b ON b.id=w.branch_id
          WHERE sb.product_id=pg_page.id
            AND ($1::boolean OR w.branch_id=ANY($2::integer[]))
            AND ($3::integer IS NULL OR w.id=$3)
          GROUP BY b.id,b.name
        ) x WHERE x.quantity::numeric>0
      ) bs ON true
    ) rows`,
      [...filterParams, limit, offset],
    ),
  ]);
  const total = count.rows[0].total;
  const items = pageRows.rows[0].items;
  return pageResult(items, total, page, limit);
}
