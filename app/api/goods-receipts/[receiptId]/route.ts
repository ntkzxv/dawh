import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor, id } from "@/lib/warehouse/core";
import { getGoodsReceipt } from "@/lib/warehouse/goods-receipts";
import { requireModuleEnabled } from "@/lib/modules/status";
export const runtime = "nodejs";
export const GET = apiRoute<{ params: Promise<{ receiptId: string }> }>(async (request, context) => { await requireModuleEnabled("warehouse"); return jsonOk(request, await getGoodsReceipt(await getActor(request), id((await context.params).receiptId))); });
