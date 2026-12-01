import { z } from "zod";

const radiusSchema = z.union([
  z.literal(200),
  z.literal(500),
  z.literal(1000),
  z.literal(2000),
]);

const dateSchema = z.coerce
  .date()
  .refine((date) => !Number.isNaN(date.getTime()), {
    message: "Enter a valid date.",
  });

function isTodayOrEarlierInNairobi(date: Date): boolean {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const selected = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

  return selected <= today;
}

const titleSchema = z.string().trim().min(3).max(80);
const categoryIdSchema = z.string().uuid();
const areaIdSchema = z.string().uuid();
const minuteSchema = z.number().int().min(0).max(1439);
const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const lostItemSchema = z.object({
  categoryId: categoryIdSchema,
  title: titleSchema,
  description: optionalText(1000),
});

export const lostWhereWhenSchema = z
  .object({
    areaId: areaIdSchema,
    occurredOn: dateSchema.refine(isTodayOrEarlierInNairobi, {
      message: "Date cannot be in the future.",
    }),
    windowStart: minuteSchema,
    windowEnd: minuteSchema,
    locationRadiusM: radiusSchema,
    specificPlace: optionalText(120),
  })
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
  });

export const lostPrivateDetailsSchema = z.object({
  brand: optionalText(60),
  color: optionalText(40),
  distinguishingMarks: optionalText(300),
  identifiers: optionalText(120),
  privateNotes: optionalText(1000),
});

export const lostDraftSchema = z.object({
  categoryId: categoryIdSchema.optional(),
  title: titleSchema.optional(),
  description: optionalText(1000),
  areaId: areaIdSchema.optional(),
  occurredOn: dateSchema
    .refine(isTodayOrEarlierInNairobi, {
      message: "Date cannot be in the future.",
    })
    .optional(),
  windowStart: minuteSchema.optional(),
  windowEnd: minuteSchema.optional(),
  locationRadiusM: radiusSchema.optional(),
  specificPlace: optionalText(120),
  brand: optionalText(60),
  color: optionalText(40),
  distinguishingMarks: optionalText(300),
  identifiers: optionalText(120),
  privateNotes: optionalText(1000),
});

export const MAX_LOST_REPORT_PHOTOS = 3;
export const MAX_LOST_REPORT_PHOTO_BYTES = 5 * 1024 * 1024;

export const photoUploadSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.number().int().positive().max(MAX_LOST_REPORT_PHOTO_BYTES),
});

export const reportPhotosSchema = z
  .array(photoUploadSchema)
  .max(MAX_LOST_REPORT_PHOTOS);

export const readyLostReportSchema = lostItemSchema
  .extend(lostWhereWhenSchema.shape)
  .extend(lostPrivateDetailsSchema.shape)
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
  });

export type LostDraftData = z.infer<typeof lostDraftSchema>;
