import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({
  withApiTiming: (_request: Request, work: () => Promise<Response>) => work(),
  timedPoolQuery: query,
}));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));

import { GET as balances } from "@/app/api/stock/balances/route";

const routeFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? routeFiles(`${dir}/${e.name}`) : e.name === "route.ts" ? [`${dir}/${e.name}`] : []);
const dirs = ["purchase-orders", "carrier-receipts", "goods-receipts", "stock", "warehouse", "issues", "reports", "supplier-receipts"];

beforeEach(() => vi.resetAllMocks());

describe("warehouse module guard", () => {
  it("returns 503 MODULE_DISABLED before auth when the module is off", async () => {
    query.mockResolvedValue({ rows: [{ is_enabled: false }] });
    const response = await balances(new Request("http://localhost/api/stock/balances", { headers: { "x-request-id": "t" } }), undefined as never);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("MODULE_DISABLED");
  });

  it("every warehouse route handler calls requireModuleEnabled(\"warehouse\")", () => {
    const files = dirs.flatMap((d) => routeFiles(`app/api/${d}`));
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      const handlers = src.match(/export const (GET|POST|PATCH|PUT|DELETE) = apiRoute/g)?.length ?? 0;
      const guards = src.match(/await requireModuleEnabled\("warehouse"\)/g)?.length ?? 0;
      expect({ file, guards }).toEqual({ file, guards: handlers });
    }
  });
});
