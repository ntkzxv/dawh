import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { query, withTransaction } = vi.hoisted(() => ({ query: vi.fn(), withTransaction: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: query }));
vi.mock("@/lib/core/db/transaction", () => ({ withTransaction }));

const rows = (isEnabled?: boolean) => ({ rows: isEnabled === undefined ? [] : [{ is_enabled: isEnabled }] });

async function load() {
  vi.resetModules();
  return import("@/lib/modules/status");
}

beforeEach(() => {
  query.mockReset();
  withTransaction.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("requireModuleEnabled cache", () => {
  it("serves the second call within TTL from cache, re-queries after TTL", async () => {
    query.mockResolvedValue(rows(true));
    const { requireModuleEnabled } = await load();
    await requireModuleEnabled("sales");
    await requireModuleEnabled("sales");
    expect(query).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5_001);
    await requireModuleEnabled("sales");
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("allows a missing row", async () => {
    query.mockResolvedValue(rows());
    const { requireModuleEnabled } = await load();
    await expect(requireModuleEnabled("sales")).resolves.toBeUndefined();
  });

  it("throws 503 for a disabled module, also from cache", async () => {
    query.mockResolvedValue(rows(false));
    const { requireModuleEnabled } = await load();
    const expected = { status: 503, code: "MODULE_DISABLED" };
    await expect(requireModuleEnabled("sales")).rejects.toMatchObject(expected);
    await expect(requireModuleEnabled("sales")).rejects.toMatchObject(expected);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("drops the cached key after updateModuleStatus", async () => {
    query.mockResolvedValue(rows(true));
    withTransaction.mockResolvedValue({});
    const { requireModuleEnabled, updateModuleStatus } = await load();
    await requireModuleEnabled("sales");
    await updateModuleStatus({ id: 1, role: "ADMIN" } as never, { moduleKey: "sales", isEnabled: true });
    await requireModuleEnabled("sales");
    expect(query).toHaveBeenCalledTimes(2);
  });
});
