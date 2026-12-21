import "server-only";

import { timedPoolQuery } from "@/lib/core/http/request-timing";
import { withTransaction } from "@/lib/core/db/transaction";
import {
  ApiError,
  NotFoundError,
  ValidationError,
} from "@/lib/core/http/errors";
import type { CatalogKind } from "@/lib/contracts/warehouse";
import { canEditCatalog, isGlobalRole } from "@/lib/contracts/warehouse-policy";
import { pageResult, parsePage } from "@/lib/warehouse/pagination";
import {
  audit,
  id,
  money,
  optionalText,
  requireBranch,
  text,
  type Actor,
} from "@/lib/warehouse/core";

type Kind = CatalogKind;

const tables: Record<Kind, string> = {
  branches: "branches",
  warehouses: "warehouses",
  suppliers: "suppliers",
  units: "units",
  "product-groups": "product_groups",
  "product-categories": "product_categories",
  brands: "brands",
  "product-models": "product_models",
  products: "products",
};

const lookupColumns: Record<Exclude<Kind, "products">, string> = {
  branches: "id,code,name,active",
  warehouses: "id,branch_id,code,name,active",
  suppliers: "id,code,name,active",
  units: "id,code,name",
  "product-groups": "id,name",
  "product-categories": "id,group_id,name",
  brands: "id,name",
  "product-models": "id,brand_id,name",
};

const editableColumns: Record<Kind, Record<string, string>> = {
  branches: {
    code: "code",
    name: "name",
    address: "address",
    active: "active",
  },
  warehouses: { code: "code", name: "name", active: "active" },
  suppliers: {
    code: "code",
    name: "name",
    contact: "contact",
    phone: "phone",
    address: "address",
    active: "active",
  },
  units: { code: "code", name: "name" },
  "product-groups": { name: "name" },
  "product-categories": { name: "name", groupId: "group_id" },
  brands: { name: "name" },
  "product-models": { name: "name", brandId: "brand_id" },
  products: {
    sku: "sku",
    name: "name",
    groupId: "group_id",
    categoryId: "category_id",
    brandId: "brand_id",
    modelId: "model_id",
    unitId: "unit_id",
    serialTracked: "serial_tracked",
    cost: "cost",
    salePrice: "sale_price",
    reorderPoint: "reorder_point",
    active: "active",
  },
};

function catalog(kind: string): { kind: Kind; table: string } {
  if (!Object.hasOwn(tables, kind))
    throw new NotFoundError("Catalog collection");
  return { kind: kind as Kind, table: tables[kind as Kind] };
}

function requireEditor(actor: Actor, kind: Kind) {
  if (!canEditCatalog(actor.role, kind))
    throw new ApiError(
      403,
      "FORBIDDEN",
      "You do not have permission for this action.",
    );
}

function reorderPoint(value: unknown): string | null {
  if (value == null) return null;
  const raw = String(value);
  if (!/^\d{1,15}(?:\.\d{1,3})?$/.test(raw)) {
    throw new ValidationError({
      reorderPoint: "Use a nonnegative quantity with at most three decimals.",
    });
  }
  return raw;
}

function createFields(
  kind: Kind,
  body: Record<string, unknown>,
): { columns: string[]; values: unknown[] } {
  switch (kind) {
    case "branches":
      return {
        columns: ["code", "name", "address"],
        values: [
          text(body.code, "code", 50),
          text(body.name, "name", 160),
          optionalText(body.address, "address", 1000),
        ],
      };
    case "warehouses":
      return {
        columns: ["branch_id", "code", "name"],
        values: [
          id(body.branchId, "branchId"),
          text(body.code, "code", 50),
          text(body.name, "name", 160),
        ],
      };
    case "suppliers":
      return {
        columns: ["code", "name", "contact", "phone", "address"],
        values: [
          text(body.code, "code", 50),
          text(body.name, "name", 160),
          optionalText(body.contact, "contact", 160),
          optionalText(body.phone, "phone", 50),
          optionalText(body.address, "address", 1000),
        ],
      };
    case "units":
      return {
        columns: ["code", "name"],
        values: [text(body.code, "code", 30), text(body.name, "name", 80)],
      };
    case "product-groups":
    case "brands":
      return { columns: ["name"], values: [text(body.name, "name", 160)] };
    case "product-categories":
      return {
        columns: ["group_id", "name"],
        values: [
          body.groupId == null ? null : id(body.groupId, "groupId"),
          text(body.name, "name", 160),
        ],
      };
    case "product-models":
      return {
        columns: ["brand_id", "name"],
        values: [
          body.brandId == null ? null : id(body.brandId, "brandId"),
          text(body.name, "name", 160),
        ],
      };
    case "products":
      return {
        columns: [
          "sku",
          "name",
          "group_id",
          "category_id",
          "brand_id",
          "model_id",
          "unit_id",
          "serial_tracked",
          "cost",
          "sale_price",
          "reorder_point",
        ],
        values: [
          text(body.sku, "sku", 80),
          text(body.name, "name", 200),
          body.groupId == null ? null : id(body.groupId, "groupId"),
          body.categoryId == null ? null : id(body.categoryId, "categoryId"),
          body.brandId == null ? null : id(body.brandId, "brandId"),
          body.modelId == null ? null : id(body.modelId, "modelId"),
          id(body.unitId, "unitId"),
          body.serialTracked === true,
          body.cost == null ? null : money(body.cost, "cost"),
          body.salePrice == null ? null : money(body.salePrice, "salePrice"),
          reorderPoint(body.reorderPoint),
        ],
      };
  }
}

function editValue(key: string, value: unknown): unknown {
  if (key === "active" || key === "serialTracked") {
    if (typeof value !== "boolean")
      throw new ValidationError({ [key]: "Use true or false." });
    return value;
  }
  if (key.endsWith("Id")) return value == null ? null : id(value, key);
  if (key === "cost" || key === "salePrice")
    return value == null ? null : money(value, key);
  if (key === "reorderPoint") return reorderPoint(value);
  return value == null ? null : text(value, key, 1000);
}

export async function listCatalog(
  actor: Actor,
  inputKind: string,
  search?: URLSearchParams,
) {
  const { kind, table } = catalog(inputKind);
  if (actor.role === "EMPLOYEE" && kind !== "branches" && kind !== "products") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "This catalog is not available to employees.",
    );
  }
  if (kind === "products" && search?.get("lookup") === "1") {
    const query = search.get("q")?.trim() ?? "";
    if (query.length > 100)
      throw new ValidationError({ q: "Use at most 100 characters." });
    const result = await timedPoolQuery(
      `SELECT id,sku,name,unit_id,serial_tracked,active${actor.role === "EMPLOYEE" ? "" : ",cost::text AS cost"} FROM app.products
      WHERE active AND ($1::text='' OR sku ILIKE '%'||$1||'%' OR name ILIKE '%'||$1||'%')
      ORDER BY sku,id LIMIT 50`,
      [query],
    );
    return result.rows;
  }
  const scoped = !isGlobalRole(actor.role);
  let where =
    scoped && kind === "branches"
      ? "WHERE id = ANY($1::integer[])"
      : scoped && kind === "warehouses"
        ? "WHERE branch_id = ANY($1::integer[])"
        : "";
  const params: unknown[] = where ? [actor.branchIds] : [];
  if (kind === "warehouses" && search?.has("branchId")) {
    params.push(id(search.get("branchId"), "branchId"));
    where += `${where ? " AND" : "WHERE"} branch_id=$${params.length}`;
  }
  if (kind !== "products" && search?.get("lookup") === "1") {
    const query = search.get("q")?.trim() ?? "";
    if (query.length > 100)
      throw new ValidationError({ q: "Use at most 100 characters." });
    params.push(query);
    const q = `$${params.length}`;
    const searchable = ["branches", "warehouses", "suppliers", "units"].includes(kind)
      ? `(code ILIKE '%'||${q}||'%' OR name ILIKE '%'||${q}||'%')`
      : `name ILIKE '%'||${q}||'%'`;
    where += `${where ? " AND" : "WHERE"} (${q}::text='' OR ${searchable})`;
    const result = await timedPoolQuery(
      `SELECT ${lookupColumns[kind]} FROM app.${table} ${where} ORDER BY id DESC LIMIT 50`,
      params,
    );
    return result.rows;
  }
  const columns =
    actor.role === "EMPLOYEE"
      ? kind === "products"
        ? "id,sku,name,unit_id,serial_tracked,active"
        : "id,code,name,active"
      : "*";
  const result = await timedPoolQuery(
    `SELECT ${columns} FROM app.${table} ${where} ORDER BY id DESC LIMIT 500`,
    params,
  );
  return result.rows;
}

export async function listCatalogPage(
  actor: Actor,
  inputKind: string,
  search: URLSearchParams,
) {
  const { kind, table } = catalog(inputKind);
  if (actor.role === "EMPLOYEE" && kind !== "branches" && kind !== "products") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "This catalog is not available to employees.",
    );
  }
  const { page, limit, offset } = parsePage(search);
  const scoped = !isGlobalRole(actor.role);
  const params: unknown[] = [];
  let scope = "true";
  if (scoped && (kind === "branches" || kind === "warehouses")) {
    params.push(actor.branchIds);
    scope = `${kind === "branches" ? "id" : "branch_id"}=ANY($1::integer[])`;
  }
  if (kind === "warehouses" && search.has("branchId")) {
    params.push(id(search.get("branchId"), "branchId"));
    scope += ` AND branch_id=$${params.length}`;
  }
  let statusFilter = "true";
  if (["branches", "warehouses", "suppliers"].includes(kind)) {
    const status = search.get("status");
    if (status === "active" || status === "inactive") {
      params.push(status === "active");
      statusFilter = `active=$${params.length}`;
    }
  }
  const filters = [scope, statusFilter];
  const usage = search.get("usage");
  const usageColumns: Partial<Record<Kind, string>> = {
    units: "unit_id",
    "product-groups": "group_id",
    "product-categories": "category_id",
    brands: "brand_id",
    "product-models": "model_id",
  };
  if (usage != null) {
    if (!usageColumns[kind] || (usage !== "assigned" && usage !== "unassigned"))
      throw new ValidationError({ usage: "Choose assigned or unassigned." });
    const assigned = `EXISTS (SELECT 1 FROM app.products p WHERE p.${usageColumns[kind]}=${table}.id)`;
    filters.push(usage === "assigned" ? assigned : `NOT ${assigned}`);
  }
  const parentFilter = kind === "product-categories"
    ? { queryKey: "groupId", column: "group_id" }
    : kind === "product-models"
      ? { queryKey: "brandId", column: "brand_id" }
      : null;
  if (parentFilter && search.has(parentFilter.queryKey)) {
    const value = search.get(parentFilter.queryKey);
    if (value === "none") {
      filters.push(`${parentFilter.column} IS NULL`);
    } else {
      params.push(id(value, parentFilter.queryKey));
      filters.push(`${parentFilter.column}=$${params.length}`);
    }
  }
  const query = search.get("q")?.trim() ?? "";
  if (query.length > 100)
    throw new ValidationError({ q: "Use at most 100 characters." });
  params.push(query);
  const q = `$${params.length}`;
  const searchable =
    kind === "products"
      ? `(sku ILIKE '%'||${q}||'%' OR name ILIKE '%'||${q}||'%')`
      : ["branches", "warehouses", "suppliers", "units"].includes(kind)
        ? `(code ILIKE '%'||${q}||'%' OR name ILIKE '%'||${q}||'%')`
        : `name ILIKE '%'||${q}||'%'`;
  const where = `WHERE ${filters.join(" AND ")} AND (${q}::text='' OR ${searchable})`;
  const columns =
    actor.role === "EMPLOYEE"
      ? kind === "products"
        ? "id,sku,name,unit_id,serial_tracked,active"
        : "id,code,name,active"
      : "*";
  const [totalResult, rows] = await Promise.all([
    timedPoolQuery<{ total: number }>(
      `SELECT COUNT(*)::integer AS total FROM app.${table} ${where}`,
      params,
    ),
    timedPoolQuery(
      `SELECT ${columns} FROM app.${table} ${where} ORDER BY id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    ),
  ]);
  return pageResult(rows.rows, totalResult.rows[0].total, page, limit);
}

export async function createCatalog(
  actor: Actor,
  inputKind: string,
  body: Record<string, unknown>,
) {
  const { kind, table } = catalog(inputKind);
  requireEditor(actor, kind);
  const { columns, values } = createFields(kind, body);
  if (kind === "warehouses") requireBranch(actor, values[0] as number);

  return withTransaction(async (client) => {
    const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
    const result = await client.query(
      `INSERT INTO app.${table}(${columns.join(", ")}) VALUES (${placeholders}) RETURNING *`,
      values,
    );
    await audit(
      client,
      actor,
      "CATALOG_CREATED",
      table,
      result.rows[0].id,
      result.rows[0],
    );
    return result.rows[0];
  });
}

export async function updateCatalog(
  actor: Actor,
  inputKind: string,
  entityId: number,
  body: Record<string, unknown>,
) {
  const { kind, table } = catalog(inputKind);
  requireEditor(actor, kind);
  const entries = Object.entries(body);
  if (!entries.length || entries.some(([key]) => !editableColumns[kind][key])) {
    throw new ValidationError({ body: "No editable fields supplied." });
  }
  const values = entries.map(([key, value]) => editValue(key, value));

  return withTransaction(async (client) => {
    const current = await client.query(
      `SELECT * FROM app.${table} WHERE id = $1 FOR UPDATE`,
      [entityId],
    );
    if (!current.rowCount) throw new NotFoundError("Catalog item");
    if (kind === "warehouses") requireBranch(actor, current.rows[0].branch_id);

    const assignments = entries
      .map(([key], index) => `${editableColumns[kind][key]} = $${index + 1}`)
      .join(", ");
    const result = await client.query(
      `UPDATE app.${table} SET ${assignments} WHERE id = $${values.length + 1} RETURNING *`,
      [...values, entityId],
    );
    await audit(
      client,
      actor,
      "CATALOG_UPDATED",
      table,
      entityId,
      result.rows[0],
      current.rows[0],
    );
    return result.rows[0];
  });
}
