import { z } from "zod";

import {
  lostWhereWhenSchema,
  reportPhotosSchema,
} from "@/lib/validation/report-lost";

const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const foundItemSchema = z.object({
  categoryId: z.string().uuid(),
  title: z.string().trim().min(3).max(80),
  description: optionalText(1000),
  brand: optionalText(60),
  color: optionalText(40),
  distinguishingMarks: optionalText(300),
  identifiers: optionalText(120),
});

export const foundWhereWhenSchema = lostWhereWhenSchema;

export const foundQuestionsSchema = z
  .object({
    questions: z
      .array(
        z.object({
          position: z.number().int().min(1).max(3),
          prompt: z.string().trim().min(8).max(120),
          answer: z.string().trim().min(1).max(200),
        }),
      )
      .min(2)
      .max(3),
    itemLocation: z.enum(["WITH_FINDER", "LEFT_AT_PLACE"]),
    itemLocationNote: optionalText(120),
  })
  .superRefine((value, context) => {
    if (value.itemLocation === "LEFT_AT_PLACE" && !value.itemLocationNote) {
      context.addIssue({
        code: "custom",
        path: ["itemLocationNote"],
        message: "Enter the name of the place.",
      });
    } else if (
      value.itemLocation === "LEFT_AT_PLACE" &&
      (value.itemLocationNote!.length < 3 ||
        value.itemLocationNote!.length > 120)
    ) {
      context.addIssue({
        code: "custom",
        path: ["itemLocationNote"],
        message: "Place name must be 3 to 120 characters.",
      });
    }
    const positions = value.questions.map((question) => question.position);
    const expected = positions.length === 3 ? [1, 2, 3] : [1, 2];
    if (
      new Set(positions).size !== positions.length ||
      positions.some((position, index) => position !== expected[index])
    ) {
      context.addIssue({
        code: "custom",
        path: ["questions"],
        message: "Questions must be in order without gaps.",
      });
    }
  });

export const foundDraftSchema = foundItemSchema.partial().extend({
  areaId: z.string().uuid().optional(),
  occurredOn: foundWhereWhenSchema.shape.occurredOn.optional(),
  windowStart: foundWhereWhenSchema.shape.windowStart.optional(),
  windowEnd: foundWhereWhenSchema.shape.windowEnd.optional(),
  locationRadiusM: foundWhereWhenSchema.shape.locationRadiusM.optional(),
  specificPlace: foundWhereWhenSchema.shape.specificPlace,
  itemLocation: z.enum(["WITH_FINDER", "LEFT_AT_PLACE"]).optional(),
  itemLocationNote: optionalText(120),
  questions: z
    .array(
      z.object({
        position: z.number().int().min(1).max(3),
        prompt: z.string().trim().min(8).max(120),
        answer: z.string().trim().min(1).max(200),
      }),
    )
    .min(2)
    .max(3)
    .optional(),
  photos: reportPhotosSchema.optional(),
});

export const readyFoundReportSchema = foundItemSchema
  .extend(foundWhereWhenSchema.shape)
  .extend(foundQuestionsSchema.shape)
  .superRefine((value, context) => {
    if (value.windowEnd <= value.windowStart) {
      context.addIssue({
        code: "custom",
        path: ["windowEnd"],
        message: "End time must be after start time.",
      });
    } else if (value.windowEnd - value.windowStart < 15) {
      context.addIssue({
        code: "custom",
        path: ["windowEnd"],
        message: "Choose a window at least 15 minutes long.",
      });
    }
    if (value.itemLocation === "LEFT_AT_PLACE" && !value.itemLocationNote) {
      context.addIssue({
        code: "custom",
        path: ["itemLocationNote"],
        message: "Enter the name of the place.",
      });
    }
    const orderedPositions = value.questions.map(({ position }) => position);
    const expected = orderedPositions.length === 3 ? [1, 2, 3] : [1, 2];
    if (
      orderedPositions.length < 2 ||
      orderedPositions.length > 3 ||
      new Set(orderedPositions).size !== orderedPositions.length ||
      orderedPositions.some((position, index) => position !== expected[index])
    ) {
      context.addIssue({
        code: "custom",
        path: ["questions"],
        message: "Questions must be in order without gaps.",
      });
    }
  });

export type FoundDraftData = z.infer<typeof foundDraftSchema>;
