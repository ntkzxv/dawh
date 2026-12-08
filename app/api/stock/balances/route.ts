import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk, jsonOkPage } from "@/lib/core/http/response";
import { getActor } from "@/lib/warehouse/core";
import { listBalances, listBalancesPage } from "@/lib/warehouse/stock";
import { requireModuleEnabled } from "@/lib/modules/status";

export const runtime = "nodejs";

export const GET = apiRoute(async (request) => {
  await requireModuleEnabled("warehouse");
  const actor = await getActor(request);
  const search = new URL(request.url).searchParams;
  if (search.has("page")) {
    const result = await listBalancesPage(actor, search);
    return jsonOkPage(request, result.items, result.page);
  }
  return jsonOk(request, await listBalances(actor, search));
});
