import { describe, expect, it, vi } from "vitest";

import {
  canRegenerate,
  codesMatch,
  expiryCountdown,
  generateCode,
  handoverScreenState,
  normaliseCode,
  triesLeft,
} from "./index";

const now = new Date("2026-12-10T10:00:00.000Z");
const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

const pending = {
  status: "PENDING" as const,
  failedEntries: 0,
  codeExpiresAt: expiresAt,
};
const verified = { status: "VERIFIED" as const };

describe("generateCode", () => {
  it("uses the injected secure integer source and pads to six digits", () => {
    const randomInt = vi.fn().mockReturnValue(4);
    expect(generateCode(randomInt)).toBe("000004");
    expect(randomInt).toHaveBeenCalledWith(0, 1_000_000);
  });

  it.each([
    [0, "000000"],
    [4, "000004"],
    [999_999, "999999"],
  ])("formats %i as a six-digit code", (value, expected) => {
    expect(generateCode(() => value)).toBe(expected);
  });
});

describe("normaliseCode", () => {
  it.each([
    ["517309", "517309"],
    ["517 309", "517309"],
    ["517-309", "517309"],
    [" 517- 309 ", "517309"],
    ["000004", "000004"],
  ])("normalises %j", (input, expected) => {
    expect(normaliseCode(input)).toBe(expected);
  });

  it.each(["", "12345", "1234567", "12a456", "12_456", "123-45"])(
    "rejects malformed code %j",
    (input) => {
      expect(normaliseCode(input)).toBeNull();
    },
  );
});

describe("codesMatch", () => {
  it("matches equal six-digit codes", () => {
    expect(codesMatch("000004", "000004")).toBe(true);
  });

  it("rejects unequal and different-length codes without throwing", () => {
    expect(codesMatch("517309", "517308")).toBe(false);
    expect(codesMatch("517309", "51730")).toBe(false);
    expect(codesMatch("517309", "5173090")).toBe(false);
    expect(codesMatch("51730x", "51730x")).toBe(false);
  });
});

describe("expiryCountdown", () => {
  it.each([
    [24 * 60, "24:00"],
    [60, "01:00"],
    [1, "00:01"],
  ])("shows %i remaining minutes", (minutes, expected) => {
    expect(
      expiryCountdown(now, new Date(now.getTime() + minutes * 60_000)),
    ).toBe(expected);
  });

  it("marks exactly at expiry and past expiry as expired", () => {
    expect(expiryCountdown(now, now)).toBe("expired");
    expect(expiryCountdown(now, new Date(now.getTime() - 1))).toBe("expired");
  });
});

describe("handoverScreenState", () => {
  it.each([
    ["owner", pending, verified, "ownerCode"],
    ["finder", pending, verified, "finderEntry"],
    ["owner", { ...pending, failedEntries: 4 }, verified, "ownerCode"],
    ["finder", { ...pending, failedEntries: 4 }, verified, "finderEntry"],
    ["owner", { ...pending, failedEntries: 5 }, verified, "ownerLocked"],
    ["finder", { ...pending, failedEntries: 5 }, verified, "finderLocked"],
    [
      "owner",
      { ...pending, codeExpiresAt: new Date(now.getTime() - 1) },
      verified,
      "ownerExpired",
    ],
    [
      "finder",
      { ...pending, codeExpiresAt: new Date(now.getTime() - 1) },
      verified,
      "finderExpired",
    ],
    ["owner", { ...pending, codeExpiresAt: now }, verified, "ownerExpired"],
    [
      "owner",
      { ...pending, status: "EXPIRED" as const },
      verified,
      "ownerExpired",
    ],
    [
      "finder",
      { ...pending, status: "EXPIRED" as const },
      verified,
      "finderExpired",
    ],
    [
      "owner",
      { ...pending, status: "COMPLETED" as const },
      { status: "CLOSED" },
      "completed",
    ],
    [
      "finder",
      { ...pending, status: "COMPLETED" as const },
      { status: "CLOSED" },
      "completed",
    ],
    ["owner", null, verified, "notFound"],
    ["finder", pending, null, "notFound"],
    ["owner", pending, { status: "VERIFYING" as const }, "notFound"],
    [
      "finder",
      { ...pending, status: "CANCELLED" as const },
      verified,
      "notFound",
    ],
  ] as const)("maps %s to %s", (role, handover, match, expected) => {
    expect(handoverScreenState(role, handover, match, now)).toBe(expected);
  });
});

describe("attempt limits", () => {
  it.each([
    [0, 5],
    [1, 4],
    [4, 1],
    [5, 0],
    [6, 0],
    [-1, 5],
  ])("returns %i tries left for %i failures", (failedEntries, expected) => {
    expect(triesLeft(failedEntries)).toBe(expected);
  });

  it.each([
    [0, true],
    [2, true],
    [3, false],
    [4, false],
  ])("regeneration count %i canRegenerate=%s", (regenerations, expected) => {
    expect(canRegenerate(regenerations)).toBe(expected);
  });
});
