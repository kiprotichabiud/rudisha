import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, resetMatchMock } = vi.hoisted(() => ({
  prismaMock: { $disconnect: vi.fn() },
  resetMatchMock: vi.fn(),
}));

vi.mock("dotenv", () => ({ config: vi.fn() }));
vi.mock("../server/db/client", () => ({ prisma: prismaMock }));
vi.mock("./match-reset", () => ({ resetMatch: resetMatchMock }));

import { main } from "./match-reset-cli";

const originalArgv = [...process.argv];

describe("match:reset runner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.exitCode = 0;
    process.argv = [
      originalArgv[0] ?? "node",
      originalArgv[1] ?? "",
      "PHO-1234",
    ];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    process.exitCode = 0;
    process.argv = originalArgv;
  });

  it("refuses production before loading database or reset service", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await main();

    expect(error).toHaveBeenCalledWith(
      "match:reset is disabled in production.",
    );
    expect(resetMatchMock).not.toHaveBeenCalled();
    expect(prismaMock.$disconnect).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });
});
