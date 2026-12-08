import { parseJsonObject } from "@/lib/core/http/body";
import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk, jsonOkPage } from "@/lib/core/http/response";
import { getActor } from "@/lib/warehouse/core";
import { createPurchaseOrder, listPurchaseOrders } from "@/lib/warehouse/purchase-orders";
import { requireModuleEnabled } from "@/lib/modules/status";
export const runtime = "nodejs";
export const GET = apiRoute(async (request) => {
  await requireModuleEnabled("warehouse");
  const result = await listPurchaseOrders(await getActor(request), new URL(request.url).searchParams);
  return jsonOkPage(request, result.items, result.page);
});
export const POST = apiRoute(async (request) => { await requireModuleEnabled("warehouse"); return jsonOk(request, await createPurchaseOrder(await getActor(request), await parseJsonObject(request)), 201); });
