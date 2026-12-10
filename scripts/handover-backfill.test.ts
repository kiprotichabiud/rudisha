import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, backfillMock } = vi.hoisted(() => ({
  prismaMock: { $disconnect: vi.fn() },
  backfillMock: vi.fn(),
}));

vi.mock("dotenv", () => ({ config: vi.fn() }));
vi.mock("../server/db/client", () => ({ prisma: prismaMock }));
vi.mock("../server/services/handover", () => ({
  backfillVerifiedHandovers: backfillMock,
}));

import { main } from "./handover-backfill";

describe("handover:backfill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.exitCode = 0;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    process.exitCode = 0;
    vi.restoreAllMocks();
  });

  it("refuses to run in production before loading the database", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await main();

    expect(error).toHaveBeenCalledWith(
      "handover:backfill is disabled in production.",
    );
    expect(backfillMock).not.toHaveBeenCalled();
    expect(prismaMock.$disconnect).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("reports only the number of backfilled handovers", async () => {
    vi.stubEnv("NODE_ENV", "test");
    backfillMock.mockResolvedValue(2);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await main();

    expect(backfillMock).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(
      "Handover backfill complete. Created 2 handover(s).",
    );
    expect(prismaMock.$disconnect).toHaveBeenCalledOnce();
    expect(process.exitCode).toBe(0);
  });
});
