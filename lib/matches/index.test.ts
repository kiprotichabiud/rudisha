import { describe, expect, it } from "vitest";

import {
  askNoun,
  bandLabel,
  expiryLabel,
  foundWhenLabel,
  matchScreenState,
  ownWhenLabel,
  partBar,
  suggestedLabel,
  verdictChip,
} from "./index";

const now = new Date("2026-11-17T08:00:00.000Z"); // 11:00 in Nairobi

describe("match date labels", () => {
  it.each([
    ["same Nairobi day", new Date("2026-11-17T20:59:00.000Z"), "Expires today"],
    ["tomorrow", new Date("2026-11-17T21:00:00.000Z"), "Expires tomorrow"],
    ["two days", new Date("2026-11-18T21:00:00.000Z"), "Expires in 2 days"],
    ["midnight in Nairobi", new Date("2026-11-16T20:59:59.999Z"), "Expired"],
  ])("labels expiry at %s", (_case, expiresAt, expected) => {
    expect(expiryLabel(now, expiresAt)).toBe(expected);
  });

  it("formats the suggestion timestamp in Nairobi time", () => {
    expect(suggestedLabel(new Date("2026-11-17T12:10:00.000Z"))).toBe(
      "Suggested Tue 17 Nov · 15:10",
    );
  });

  it("shows the owner's date and time window, but only the found date", () => {
    const date = new Date("2026-11-14T00:00:00.000Z");
    expect(ownWhenLabel(date, 13 * 60, 15 * 60)).toBe(
      "Sat 14 Nov · 13:00–15:00",
    );
    expect(foundWhenLabel(date)).toBe("Sat 14 Nov");
  });
});

describe("match presentation helpers", () => {
  it.each([
    ["phone", "Is this your phone?"],
    ["wallet", "Is this your wallet?"],
    ["keys", "Is this your keys?"],
    ["bag", "Is this your bag?"],
    ["clothing", "Is this your item?"],
    ["jewellery", "Is this your jewellery?"],
    ["id-or-documents", "Is this yours?"],
    ["unknown-category", "Is this yours?"],
  ])("uses the approved noun for %s", (slug, expected) => {
    expect(askNoun(slug)).toBe(expected);
  });

  it.each([
    [0, 30, 0],
    [15, 30, 50],
    [30, 30, 100],
    [-1, 30, 0],
    [40, 30, 100],
    [1, 0, 0],
  ])("clamps score %i of %i to %i percent", (score, max, expected) => {
    expect(partBar(score, max)).toBe(expected);
  });

  it.each([
    ["MATCH", { variant: "success", label: "MATCH" }],
    ["CLOSE", { variant: "highlight", label: "CLOSE" }],
    ["DIFFERENT", { variant: "different", label: "DIFFERENT" }],
    ["LOCKED", { variant: "dark", label: "LOCKED" }],
  ] as const)("maps %s to its chip treatment", (verdict, expected) => {
    expect(verdictChip(verdict)).toEqual(expected);
  });

  it.each([
    [0, null],
    [59, null],
    [60, "Possible"],
    [70, "Likely"],
    [85, "Very likely"],
    [100, "Very likely"],
  ])("reuses the match band for score %i", (score, expected) => {
    expect(bandLabel(score)).toBe(expected);
  });
});

describe("matchScreenState", () => {
  it.each([
    ["SUGGESTED", new Date("2026-11-17T08:00:00.001Z"), "actionable"],
    ["SUGGESTED", new Date("2026-11-17T07:59:59.999Z"), "expired"],
    ["DISMISSED", new Date("2026-11-18T00:00:00.000Z"), "dismissed"],
    ["VERIFYING", new Date("2026-11-18T00:00:00.000Z"), "claimed"],
    ["VERIFIED", new Date("2026-11-18T00:00:00.000Z"), "inProgress"],
    ["REJECTED", new Date("2026-11-18T00:00:00.000Z"), "inProgress"],
    ["CLOSED", new Date("2026-11-18T00:00:00.000Z"), "inProgress"],
    ["EXPIRED", new Date("2026-11-18T00:00:00.000Z"), "inProgress"],
  ] as const)("maps %s to %s", (status, expiresAt, expected) => {
    expect(matchScreenState({ status, expiresAt }, now)).toBe(expected);
  });
});
