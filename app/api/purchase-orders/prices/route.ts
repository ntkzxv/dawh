import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor } from "@/lib/warehouse/core";
import { getPurchaseOrderPriceHistory } from "@/lib/warehouse/purchase-orders";

export const runtime = "nodejs";

export const GET = apiRoute(async (request) => {
  const supplierId = new URL(request.url).searchParams.get("supplierId");
  return jsonOk(
    request,
    await getPurchaseOrderPriceHistory(await getActor(request), supplierId),
  );
});
