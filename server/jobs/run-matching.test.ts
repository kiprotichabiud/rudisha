import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock, matchingMock } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    matchRun: { create: vi.fn(), update: vi.fn() },
  };
  return {
    txMock: tx,
    prismaMock: {
      $transaction: vi.fn(),
      report: { findMany: vi.fn() },
    },
    matchingMock: {
      createMatch: vi.fn(),
      evaluateLostReport: vi.fn(),
      expireMatches: vi.fn(),
    },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: prismaMock }));
vi.mock("@/server/services/matching", () => matchingMock);

import { MatchRunStatus } from "@/generated/prisma/client";
import { runMatching } from "./run-matching";

const lostReport = (id: string) => ({
  id,
  reporterId: "owner-1",
  type: "LOST" as const,
  status: "OPEN" as const,
  categoryId: "category-1",
  areaId: "area-1",
  title: "Phone",
  description: null,
  specificPlace: null,
  locationRadiusM: 500,
  occurredOn: new Date("2026-12-03T00:00:00Z"),
  windowStart: 600,
  windowEnd: 720,
  brand: null,
  color: null,
  distinguishingMarks: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (tx: typeof txMock) => unknown) => callback(txMock),
  );
  txMock.$queryRaw.mockResolvedValue([{ locked: true }]);
  txMock.matchRun.create.mockResolvedValue({ id: "run-1" });
  txMock.matchRun.update.mockResolvedValue({ id: "run-1" });
  prismaMock.report.findMany.mockResolvedValue([]);
  matchingMock.evaluateLostReport.mockResolvedValue({
    candidates: [],
    pairsEvaluated: 0,
  });
  matchingMock.createMatch.mockResolvedValue({ id: "match-1" });
  matchingMock.expireMatches.mockResolvedValue(0);
});

describe("runMatching", () => {
  it("records an OK run with zero counts when there is no work", async () => {
    const result = await runMatching({ now: new Date("2026-12-03T12:00:00Z") });

    expect(result).toEqual({
      status: MatchRunStatus.OK,
      pairsEvaluated: 0,
      matchesCreated: 0,
      matchesExpired: 0,
    });
    expect(prismaMock.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      maxWait: 15_000,
      timeout: 60_000,
    });
    expect(txMock.matchRun.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: MatchRunStatus.RUNNING,
        algoVersion: "v1",
      }),
      select: { id: true },
    });
    expect(txMock.matchRun.update).toHaveBeenCalledWith({
      where: { id: "run-1" },
      data: expect.objectContaining({
        status: MatchRunStatus.OK,
        pairsEvaluated: 0,
        matchesCreated: 0,
        matchesExpired: 0,
      }),
    });
  });

  it("records SKIPPED when another run holds the advisory lock", async () => {
    txMock.$queryRaw.mockResolvedValue([{ locked: false }]);

    const result = await runMatching();

    expect(result.status).toBe(MatchRunStatus.SKIPPED);
    expect(txMock.matchRun.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: MatchRunStatus.SKIPPED,
        errorSummary: "Another matching run holds the advisory lock.",
      }),
    });
    expect(prismaMock.report.findMany).not.toHaveBeenCalled();
  });

  it("skips a concurrent second run while the first holds the lock", async () => {
    let releaseBatch: ((value: never[]) => void) | undefined;
    prismaMock.report.findMany.mockImplementationOnce(
      () => new Promise((resolve) => (releaseBatch = resolve)),
    );
    txMock.$queryRaw
      .mockResolvedValueOnce([{ locked: true }])
      .mockResolvedValueOnce([{ locked: false }]);

    const firstRun = runMatching();
    await vi.waitFor(() =>
      expect(prismaMock.report.findMany).toHaveBeenCalledTimes(1),
    );
    const secondRun = await runMatching();
    releaseBatch?.([]);
    const firstResult = await firstRun;

    expect(secondRun.status).toBe(MatchRunStatus.SKIPPED);
    expect(firstResult.status).toBe(MatchRunStatus.OK);
  });

  it("counts and skips a failing pair without aborting the remaining reports", async () => {
    prismaMock.report.findMany.mockResolvedValueOnce([
      lostReport("lost-1"),
      lostReport("lost-2"),
    ]);
    matchingMock.evaluateLostReport
      .mockResolvedValueOnce({
        candidates: [{ id: "found-1" }],
        pairsEvaluated: 1,
      })
      .mockResolvedValueOnce({
        candidates: [{ id: "found-2" }],
        pairsEvaluated: 1,
      });
    matchingMock.createMatch
      .mockRejectedValueOnce(new Error("private report text"))
      .mockResolvedValueOnce({ id: "match-2" });

    const result = await runMatching();

    expect(result).toEqual({
      status: MatchRunStatus.FAILED,
      pairsEvaluated: 2,
      matchesCreated: 1,
      matchesExpired: 0,
    });
    expect(matchingMock.evaluateLostReport).toHaveBeenCalledTimes(2);
    expect(txMock.matchRun.update).toHaveBeenCalledWith({
      where: { id: "run-1" },
      data: expect.objectContaining({
        errorSummary: "Skipped 1 report or pair failure(s).",
      }),
    });
    expect(JSON.stringify(txMock.matchRun.update.mock.calls)).not.toContain(
      "private report text",
    );
  });

  it("selects no photos, identifiers, or private fields outside scoring inputs", async () => {
    prismaMock.report.findMany.mockResolvedValueOnce([lostReport("lost-1")]);

    await runMatching();

    const query = prismaMock.report.findMany.mock.calls[0]?.[0];
    expect(query.select).not.toHaveProperty("photos");
    expect(query.select).not.toHaveProperty("identifiers");
  });
});
