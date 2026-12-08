import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/warehouse/core";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: query }));
vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));

import { clearDashboardCache, getWarehouseDashboard } from "@/lib/warehouse/dashboard";

const actorOf = (role: Actor["role"], branchIds: number[]): Actor => ({ id: 1, authUserId: "u", role, branchIds, name: "T", email: "t@x.test", image: null });

beforeEach(() => {
  query.mockReset().mockResolvedValue({ rows: [{}], rowCount: 1 });
  clearDashboardCache();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("getWarehouseDashboard cache", () => {
  it("hits within 15s, reloads after, and keys by scope and params", async () => {
    const manager = actorOf("MANAGER", [2, 1]);
    await getWarehouseDashboard(manager);
    const calls = query.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    await getWarehouseDashboard(actorOf("MANAGER", [1, 2]));
    expect(query).toHaveBeenCalledTimes(calls);
    await getWarehouseDashboard(actorOf("MANAGER", [3]));
    expect(query.mock.calls.length).toBe(calls * 2);
    await getWarehouseDashboard(manager, new URLSearchParams("from=2026-01-01&to=2026-01-02"));
    expect(query.mock.calls.length).toBe(calls * 3);
    vi.advanceTimersByTime(15_001);
    await getWarehouseDashboard(manager);
    expect(query.mock.calls.length).toBe(calls * 4);
  });

  it("still validates input on a would-be cache hit", async () => {
    await expect(getWarehouseDashboard(actorOf("MANAGER", [1]), new URLSearchParams("from=2026-01-01"))).rejects.toMatchObject({ status: 400 });
  });
});
