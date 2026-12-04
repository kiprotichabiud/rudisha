import { describe, expect, it } from "vitest";

import {
  band,
  makeReference,
  normalizeText,
  scorePair,
  similarity,
} from "./index";
import { figmaFound, figmaLost } from "./fixtures";

describe("matching normalization and similarity", () => {
  it("normalizes punctuation, stop words, case, and English/Kiswahili synonyms", () => {
    expect(normalizeText("A smartphone, simu ya black phone!")).toBe(
      "phone phone black phone",
    );
    expect(normalizeText("Funguo and keys")).toBe("key key");
  });

  it.each([
    ["", "phone", 0],
    ["phone", "phone", 1],
    ["smartphone", "simu", 1],
  ])("computes Dice trigram similarity", (a, b, expected) => {
    expect(similarity(a, b)).toBe(expected);
  });

  it("keeps typo similarity above zero", () => {
    expect(similarity("samsung", "samsnug")).toBeGreaterThan(0);
  });
});

describe("scorePair", () => {
  it("scores the Figma example at 70 or above", () => {
    expect(scorePair(figmaLost, figmaFound).score).toBeGreaterThanOrEqual(70);
  });

  it.each([
    [{ ...figmaFound, areaId: "CBD" }, "area"],
    [{ ...figmaFound, categoryId: "keys" }, "category"],
    [
      { ...figmaFound, occurredOn: new Date("2027-01-10T00:00:00+03:00") },
      "time",
    ],
    [
      {
        ...figmaFound,
        occurredOn: new Date("2026-12-01T00:00:00+03:00"),
        windowStart: 10 * 60,
        windowEnd: 10 * 60,
      },
      "early time",
    ],
  ])("rejects ineligible pairs by %s", (found) => {
    expect(scorePair(figmaLost, found).eligible).toBe(false);
  });

  it("scores different brand and colour lower than the Figma pair", () => {
    const baseline = scorePair(figmaLost, figmaFound);
    const changed = scorePair(figmaLost, {
      ...figmaFound,
      brand: "Apple",
      color: "white",
    });
    expect(changed.score).toBeLessThan(baseline.score);
  });

  it("scores unrelated text and attributes below 60 despite shared area/category/time", () => {
    const result = scorePair(figmaLost, {
      ...figmaFound,
      title: "unrelated object",
      description: "nothing else in common",
      brand: null,
      color: null,
      distinguishingMarks: null,
    });
    expect(result.score).toBeLessThan(60);
  });

  it("bounds every score part and never reads identifiers", () => {
    const lost = new Proxy(figmaLost, {
      get(target, key, receiver) {
        if (key === "identifiers" || key === "serialNumber" || key === "imei")
          throw new Error("identifier read");
        return Reflect.get(target, key, receiver);
      },
    });
    const found = new Proxy(figmaFound, {
      get(target, key, receiver) {
        if (key === "identifiers" || key === "serialNumber" || key === "imei")
          throw new Error("identifier read");
        return Reflect.get(target, key, receiver);
      },
    });
    const result = scorePair(lost, found);
    expect(result.scoreLocation).toBeLessThanOrEqual(30);
    expect(result.scoreText).toBeLessThanOrEqual(40);
    expect(result.scoreAttributes).toBeLessThanOrEqual(30);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

describe("bands and references", () => {
  it.each([
    [59, null],
    [60, "Possible"],
    [69, "Possible"],
    [70, "Likely"],
    [84, "Likely"],
    [85, "Very likely"],
  ] as const)("maps score %i", (score, expected) => {
    expect(band(score)).toBe(expected);
  });

  it("creates a category prefix and four digit reference", () => {
    expect(makeReference("phone", () => 0.0316)).toBe("PHO-0316");
  });
});
