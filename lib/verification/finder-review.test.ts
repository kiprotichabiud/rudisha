import { describe, expect, it } from "vitest";

import { finderReviewScreenState } from "./index";

const attempt = (
  attemptNo: number,
  status: "PENDING" | "APPROVED" | "REJECTED",
) => ({
  attemptNo,
  status,
});

describe("finderReviewScreenState", () => {
  it.each([
    ["no match", null, [], "notFound"],
    ["verifying, no attempts", { status: "VERIFYING" as const }, [], "waiting"],
    [
      "verifying, pending answers",
      { status: "VERIFYING" as const },
      [attempt(1, "PENDING")],
      "review",
    ],
    [
      "verifying, rejected with attempts left",
      { status: "VERIFYING" as const },
      [attempt(1, "REJECTED")],
      "rejected",
    ],
    [
      "verified",
      { status: "VERIFIED" as const },
      [attempt(1, "APPROVED")],
      "approved",
    ],
    [
      "rejected after three attempts",
      { status: "REJECTED" as const },
      [attempt(1, "REJECTED"), attempt(2, "REJECTED"), attempt(3, "REJECTED")],
      "exhausted",
    ],
    ["suggested", { status: "SUGGESTED" as const }, [], "notFound"],
    ["closed", { status: "CLOSED" as const }, [], "notFound"],
  ])("%s", (_name, match, attempts, expected) => {
    expect(finderReviewScreenState(match, attempts)).toBe(expected);
  });

  it("uses the latest attempt, not the first, when deciding", () => {
    expect(
      finderReviewScreenState({ status: "VERIFYING" }, [
        attempt(2, "PENDING"),
        attempt(1, "REJECTED"),
      ]),
    ).toBe("review");
  });
});
