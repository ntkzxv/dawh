import { beforeEach, describe, expect, it, vi } from "vitest";

const { connect, clientQuery, release } = vi.hoisted(() => ({ connect: vi.fn(), clientQuery: vi.fn(), release: vi.fn() }));
vi.mock("@/lib/core/http/request-timing", () => ({ timedPoolConnect: connect }));

import { withRetryableTransaction } from "@/lib/core/db/transaction";

const pgError = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  connect.mockReset().mockResolvedValue({ query: clientQuery, release });
  clientQuery.mockReset().mockResolvedValue({});
  release.mockReset();
});

describe("withRetryableTransaction", () => {
  it("retries a deadlock (40P01) and returns the later result", async () => {
    const work = vi.fn().mockRejectedValueOnce(pgError("40P01")).mockResolvedValueOnce("ok");
    await expect(withRetryableTransaction(work)).resolves.toBe("ok");
    expect(work).toHaveBeenCalledTimes(2);
    expect(clientQuery.mock.calls.map(([sql]) => sql)).toEqual(["BEGIN", "ROLLBACK", "BEGIN", "COMMIT"]);
  });

  it("retries serialization failures (40001)", async () => {
    const work = vi.fn().mockRejectedValueOnce(pgError("40001")).mockResolvedValueOnce(1);
    await expect(withRetryableTransaction(work)).resolves.toBe(1);
  });

  it("gives up after 3 attempts", async () => {
    const work = vi.fn().mockRejectedValue(pgError("40P01"));
    await expect(withRetryableTransaction(work)).rejects.toMatchObject({ code: "40P01" });
    expect(work).toHaveBeenCalledTimes(3);
  });

  it("does not retry other errors", async () => {
    const work = vi.fn().mockRejectedValue(pgError("23505"));
    await expect(withRetryableTransaction(work)).rejects.toMatchObject({ code: "23505" });
    expect(work).toHaveBeenCalledTimes(1);
  });
});
