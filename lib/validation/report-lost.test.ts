import { describe, expect, it } from "vitest";

import {
  lostItemSchema,
  lostPrivateDetailsSchema,
  lostWhereWhenSchema,
  photoUploadSchema,
  reportPhotosSchema,
  readyLostReportSchema,
} from "./report-lost";

const ids = {
  categoryId: "00000000-0000-4000-8000-000000000001",
  areaId: "00000000-0000-4000-8000-000000000002",
};

describe("lost item schema", () => {
  it("accepts a trimmed title and category id", () => {
    expect(
      lostItemSchema.parse({
        ...ids,
        title: "  Phone  ",
        description: " case is scratched ",
      }),
    ).toMatchObject({ title: "Phone", description: "case is scratched" });
  });

  it("rejects malformed category ids and titles outside 3–80 characters", () => {
    expect(
      lostItemSchema.safeParse({ categoryId: "bad", title: "Phone" }).success,
    ).toBe(false);
    expect(lostItemSchema.safeParse({ ...ids, title: "ab" }).success).toBe(
      false,
    );
    expect(
      lostItemSchema.safeParse({ ...ids, title: "x".repeat(81) }).success,
    ).toBe(false);
  });
});

describe("where and when schema", () => {
  const valid = {
    ...ids,
    occurredOn: "2020-11-14",
    windowStart: 13 * 60,
    windowEnd: 15 * 60,
    locationRadiusM: 500,
    specificPlace: "Sarit Centre",
  };

  it("accepts a past date, valid time window and supported radius", () => {
    expect(lostWhereWhenSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a future date, equal or short times, and unsupported radius", () => {
    const tomorrow = new Date(Date.now() + 2 * 86400000)
      .toISOString()
      .slice(0, 10);
    expect(
      lostWhereWhenSchema.safeParse({ ...valid, occurredOn: tomorrow }).success,
    ).toBe(false);
    expect(
      lostWhereWhenSchema.safeParse({ ...valid, windowEnd: valid.windowStart })
        .success,
    ).toBe(false);
    expect(
      lostWhereWhenSchema.safeParse({
        ...valid,
        windowEnd: valid.windowStart + 14,
      }).success,
    ).toBe(false);
    expect(
      lostWhereWhenSchema.safeParse({ ...valid, locationRadiusM: 300 }).success,
    ).toBe(false);
  });

  it("accepts the minimum fifteen-minute window", () => {
    expect(
      lostWhereWhenSchema.safeParse({
        ...valid,
        windowEnd: valid.windowStart + 15,
      }).success,
    ).toBe(true);
  });
});

describe("private details schema", () => {
  it("accepts optional details at their limits and rejects overlong values", () => {
    expect(
      lostPrivateDetailsSchema.safeParse({
        brand: "b".repeat(60),
        color: "c".repeat(40),
        distinguishingMarks: "m".repeat(300),
        identifiers: "i".repeat(120),
        privateNotes: "n".repeat(1000),
      }).success,
    ).toBe(true);
    expect(
      lostPrivateDetailsSchema.safeParse({ brand: "b".repeat(61) }).success,
    ).toBe(false);
    expect(
      lostPrivateDetailsSchema.safeParse({ color: "c".repeat(41) }).success,
    ).toBe(false);
    expect(
      lostPrivateDetailsSchema.safeParse({
        distinguishingMarks: "m".repeat(301),
      }).success,
    ).toBe(false);
    expect(
      lostPrivateDetailsSchema.safeParse({ privateNotes: "n".repeat(1001) })
        .success,
    ).toBe(false);
    expect(
      lostPrivateDetailsSchema.safeParse({ identifiers: "i".repeat(121) })
        .success,
    ).toBe(false);
  });
});

describe("report photo validation", () => {
  const photo = { contentType: "image/jpeg", sizeBytes: 1024 } as const;

  it("accepts supported image types within the five-megabyte limit", () => {
    expect(photoUploadSchema.safeParse(photo).success).toBe(true);
    expect(
      photoUploadSchema.safeParse({
        contentType: "image/webp",
        sizeBytes: 5 * 1024 * 1024,
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported types, oversized files and a fourth photo", () => {
    expect(
      photoUploadSchema.safeParse({
        contentType: "application/pdf",
        sizeBytes: 1024,
      }).success,
    ).toBe(false);
    expect(
      photoUploadSchema.safeParse({
        ...photo,
        sizeBytes: 5 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false);
    expect(reportPhotosSchema.safeParse([photo, photo, photo]).success).toBe(
      true,
    );
    expect(
      reportPhotosSchema.safeParse([photo, photo, photo, photo]).success,
    ).toBe(false);
  });
});

describe("ready lost report schema", () => {
  it("requires item and where fields while allowing private details to be empty", () => {
    expect(
      readyLostReportSchema.safeParse({
        ...ids,
        title: "Phone",
        occurredOn: "2020-11-14",
        windowStart: 780,
        windowEnd: 900,
        locationRadiusM: 500,
      }).success,
    ).toBe(true);
    expect(
      readyLostReportSchema.safeParse({ ...ids, title: "Phone" }).success,
    ).toBe(false);
  });
});
