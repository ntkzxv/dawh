import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor, id } from "@/lib/warehouse/core";
import { receiveTransfer } from "@/lib/warehouse/stock-documents";
import { requireModuleEnabled } from "@/lib/modules/status";

export const runtime = "nodejs";

export const POST = apiRoute<{ params: Promise<{ documentId: string }> }>(
  async (request, context) => {
    await requireModuleEnabled("warehouse");
    const actor = await getActor(request);
    const documentId = id((await context.params).documentId);
    return jsonOk(request, await receiveTransfer(actor, documentId));
  },
);
