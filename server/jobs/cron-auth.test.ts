import { describe, expect, it } from "vitest";

import { hasValidCronAuthorization } from "./cron-auth";

describe("hasValidCronAuthorization", () => {
  it.each([null, "", "Basic secret", "Bearer wrong", "Bearer secret extra"])(
    "rejects malformed or wrong authorization headers: %s",
    (header) => {
      expect(hasValidCronAuthorization(header, "secret")).toBe(false);
    },
  );

  it("rejects a missing configured secret", () => {
    expect(hasValidCronAuthorization("Bearer secret", undefined)).toBe(false);
    expect(hasValidCronAuthorization("Bearer secret", "")).toBe(false);
  });

  it("accepts the configured bearer secret", () => {
    expect(hasValidCronAuthorization("Bearer secret", "secret")).toBe(true);
  });
});
