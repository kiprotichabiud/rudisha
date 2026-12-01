import { describe, expect, it } from "vitest";

import {
  foundItemSchema,
  foundQuestionsSchema,
  foundWhereWhenSchema,
  readyFoundReportSchema,
} from "./report-found";

const ids = {
  categoryId: "00000000-0000-4000-8000-000000000001",
  areaId: "00000000-0000-4000-8000-000000000002",
};

const questions = [
  {
    position: 1,
    prompt: "What is on the lock screen?",
    answer: "  blue flower  ",
  },
  {
    position: 2,
    prompt: "Any scratches, stickers or marks?",
    answer: "small scratch",
  },
];

const fullFoundReport = {
  ...ids,
  title: "A black smartphone",
  description: "Private details",
  brand: "Brand",
  color: "Black",
  distinguishingMarks: "Scratch",
  identifiers: "serial",
  occurredOn: new Date("2020-11-14T00:00:00Z"),
  windowStart: 780,
  windowEnd: 900,
  locationRadiusM: 200,
  specificPlace: "Sarit Centre",
  questions,
  itemLocation: "WITH_FINDER" as const,
};

describe("found report validation", () => {
  it("accepts a general item title and optional private fields", () => {
    expect(
      foundItemSchema.safeParse({
        categoryId: ids.categoryId,
        title: " A black phone ",
      }).success,
    ).toBe(true);
    expect(
      foundItemSchema.safeParse({ categoryId: ids.categoryId, title: "x" })
        .success,
    ).toBe(false);
  });

  it("reuses lost location validation and accepts the found default radius", () => {
    expect(
      foundWhereWhenSchema.safeParse({
        areaId: ids.areaId,
        occurredOn: new Date("2020-11-14"),
        windowStart: 780,
        windowEnd: 900,
        locationRadiusM: 200,
      }).success,
    ).toBe(true);
    expect(
      foundWhereWhenSchema.safeParse({
        areaId: ids.areaId,
        occurredOn: new Date("2020-11-14"),
        windowStart: 780,
        windowEnd: 780,
        locationRadiusM: 200,
      }).success,
    ).toBe(false);
  });

  it("requires 2–3 ordered questions and validates trimmed prompt/answer lengths", () => {
    expect(
      foundQuestionsSchema.safeParse({ questions, itemLocation: "WITH_FINDER" })
        .success,
    ).toBe(true);
    expect(
      foundQuestionsSchema.safeParse({
        questions: [questions[0]],
        itemLocation: "WITH_FINDER",
      }).success,
    ).toBe(false);
    expect(
      foundQuestionsSchema.safeParse({
        questions: [
          { ...questions[0], position: 2 },
          { ...questions[1], position: 3 },
        ],
        itemLocation: "WITH_FINDER",
      }).success,
    ).toBe(false);
    expect(
      foundQuestionsSchema.safeParse({
        questions: [{ ...questions[0], prompt: "short" }, questions[1]],
        itemLocation: "WITH_FINDER",
      }).success,
    ).toBe(false);
    expect(
      foundQuestionsSchema.safeParse({
        questions: [{ ...questions[0], answer: " " }, questions[1]],
        itemLocation: "WITH_FINDER",
      }).success,
    ).toBe(false);
  });

  it("requires a place name only when the item was left at a place", () => {
    expect(
      foundQuestionsSchema.safeParse({
        questions,
        itemLocation: "LEFT_AT_PLACE",
      }).success,
    ).toBe(false);
    expect(
      foundQuestionsSchema.safeParse({
        questions,
        itemLocation: "LEFT_AT_PLACE",
        itemLocationNote: "CBD reception",
      }).success,
    ).toBe(true);
  });

  it("rejects incomplete found reports", () => {
    expect(readyFoundReportSchema.safeParse(fullFoundReport).success).toBe(
      true,
    );
    expect(
      readyFoundReportSchema.safeParse({ ...fullFoundReport, windowEnd: 780 })
        .success,
    ).toBe(false);
  });
});
