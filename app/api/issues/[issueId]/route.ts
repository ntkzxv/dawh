import { apiRoute } from "@/lib/core/http/handler";
import { jsonOk } from "@/lib/core/http/response";
import { getActor, id } from "@/lib/warehouse/core";
import { getIssue } from "@/lib/warehouse/issues";
import { requireModuleEnabled } from "@/lib/modules/status";
export const runtime = "nodejs";
export const GET = apiRoute<{ params: Promise<{ issueId: string }> }>(async (request, context) => { await requireModuleEnabled("warehouse"); return jsonOk(request, await getIssue(await getActor(request), id((await context.params).issueId))); });
