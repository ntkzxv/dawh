import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { query, requireSession } = vi.hoisted(() => ({ query: vi.fn(), requireSession: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolQuery: query, addRequestTiming: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireSession }));

import { clearActorCache, getActor } from "@/lib/warehouse/access";

const row = (extra: Record<string, unknown> = {}) => ({
  rows: [{ id: 1, auth_user_id: "u1", role: "MANAGER", deleted_at: null, banned: false, branch_ids: [7], name: "N", email: "e@x.test", image: null, ...extra }],
});

beforeEach(() => {
  query.mockReset();
  requireSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  clearActorCache();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("getActor cache", () => {
  it("serves repeat calls from cache within 30s and re-queries after expiry", async () => {
    query.mockResolvedValue(row());
    await getActor();
    await getActor();
    expect(query).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(30_001);
    await getActor();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("re-queries after clearActorCache and then sees the new role", async () => {
    query.mockResolvedValueOnce(row()).mockResolvedValueOnce(row({ role: "EMPLOYEE" }));
    expect((await getActor()).role).toBe("MANAGER");
    clearActorCache();
    expect((await getActor()).role).toBe("EMPLOYEE");
  });

  it("never caches a disabled account", async () => {
    query.mockResolvedValue(row({ banned: true }));
    await expect(getActor()).rejects.toMatchObject({ status: 403 });
    await expect(getActor()).rejects.toMatchObject({ status: 403 });
    expect(query).toHaveBeenCalledTimes(2);
  });
});
