import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor } from "@/lib/warehouse/core";
import { getWarehouseOverview } from "@/lib/warehouse/overview";
import { requireModuleEnabled } from "@/lib/modules/status";

export const runtime = "nodejs";

export const GET = apiRoute(async (request) => {
  await requireModuleEnabled("warehouse");
  return jsonOk(request, await getWarehouseOverview(await getActor(request)));
});
