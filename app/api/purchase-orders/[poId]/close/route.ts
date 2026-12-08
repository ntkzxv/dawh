import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor, id } from "@/lib/warehouse/core";
import { closePurchaseOrder } from "@/lib/warehouse/purchase-orders";
import { requireModuleEnabled } from "@/lib/modules/status";
export const runtime = "nodejs";
export const POST = apiRoute<{ params: Promise<{ poId: string }> }>(async (request, context) => { await requireModuleEnabled("warehouse"); return jsonOk(request, await closePurchaseOrder(await getActor(request), id((await context.params).poId))); });
