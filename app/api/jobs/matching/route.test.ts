import { beforeEach, describe, expect, it, vi } from "vitest";

const { runMatching } = vi.hoisted(() => ({ runMatching: vi.fn() }));

vi.mock("@/server/jobs/run-matching", () => ({ runMatching }));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = "route-test-secret";
});

describe("GET /api/jobs/matching", () => {
  it.each([null, "Bearer wrong"])(
    "returns a detail-free 401 for %s",
    async (authorization) => {
      const response = await GET(
        new Request("http://localhost/api/jobs/matching", {
          headers: authorization ? { authorization } : {},
        }),
      );

      expect(response.status).toBe(401);
      expect(await response.text()).toBe("");
      expect(runMatching).not.toHaveBeenCalled();
    },
  );

  it("returns the count-only run summary with the configured secret", async () => {
    runMatching.mockResolvedValue({
      status: "OK",
      pairsEvaluated: 2,
      matchesCreated: 1,
      matchesExpired: 0,
    });

    const response = await GET(
      new Request("http://localhost/api/jobs/matching", {
        headers: { authorization: "Bearer route-test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "OK",
      pairsEvaluated: 2,
      matchesCreated: 1,
      matchesExpired: 0,
    });
    expect(runMatching).toHaveBeenCalledTimes(1);
  });
});
