import { z } from "zod";

import { isAllowedImageDataUrl } from "~/lib/image-data-url";
import {
  MAX_TANK_PHOTO_DATA_URL_CHARS,
  normalizeTankCode,
} from "~/lib/tank-levels";

function emptyToUndefined(value: unknown) {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }
  return value;
}

function emptyToNull(value: unknown) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  return value;
}

const optionalNonNegativeKg = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number({ error: "Enter a valid level (kg)." })
    .int("Level must be a whole number of kg.")
    .nonnegative("Level cannot be negative.")
    .optional(),
);

const optionalNote = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(500, "Note must be 500 characters or fewer.")
    .nullable()
    .optional(),
);

const optionalPhotoDataUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .max(
      MAX_TANK_PHOTO_DATA_URL_CHARS,
      "Photo is too large — try a smaller image.",
    )
    .refine(
      (value) =>
        value == null ||
        value === "" ||
        isAllowedImageDataUrl(value, MAX_TANK_PHOTO_DATA_URL_CHARS),
      "Photo must be a PNG, JPEG, or WebP image.",
    )
    .nullable()
    .optional(),
);

/**
 * Day log: `day` plus `levelKg.<tankId>`, optional `note.<tankId>` and
 * `photoDataUrl.<tankId>` fields.
 *
 * Conform's path parser only accepts numeric brackets (`items[0]`), so cuid
 * keys must use dot notation (`levelKg.cm…`). Empty levels are skipped (do
 * not wipe existing readings). Notes/photos apply only when a level is saved
 * for that tank in the same submit (or when updating an existing reading's
 * level).
 */
export const tankDaySaveSchema = z
  .object({
    day: z
      .string({ error: "Choose a date." })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
    intent: z.enum(["save", "confirm"]).optional().default("save"),
    levelKg: z.record(z.string(), optionalNonNegativeKg).optional(),
    note: z.record(z.string(), optionalNote).optional(),
    photoDataUrl: z.record(z.string(), optionalPhotoDataUrl).optional(),
  })
  .transform((value) => {
    const entries: Array<{
      tankId: string;
      levelKg: number;
      note: string | null | undefined;
      photoDataUrl: string | null | undefined;
    }> = [];
    for (const [tankId, levelKg] of Object.entries(value.levelKg ?? {})) {
      if (levelKg == null || !tankId) {
        continue;
      }
      const note = value.note?.[tankId];
      const photoDataUrl = value.photoDataUrl?.[tankId];
      entries.push({
        tankId,
        levelKg,
        note: note === undefined ? undefined : note,
        photoDataUrl:
          photoDataUrl === undefined ? undefined : photoDataUrl,
      });
    }
    return {
      day: value.day,
      intent: value.intent ?? "save",
      entries,
    };
  });

export type TankDaySaveValue = z.infer<typeof tankDaySaveSchema>;

/** Form field name for a tank level input (Conform-compatible). */
export function tankLevelFieldName(tankId: string): string {
  return `levelKg.${tankId}`;
}

export function tankNoteFieldName(tankId: string): string {
  return `note.${tankId}`;
}

export function tankPhotoFieldName(tankId: string): string {
  return `photoDataUrl.${tankId}`;
}

const optionalLimitKg = z.preprocess(
  emptyToNull,
  z.coerce
    .number({ error: "Enter a whole number of kg." })
    .int("Limit must be a whole number.")
    .nonnegative("Limit cannot be negative.")
    .nullable()
    .optional(),
);

export const tankUpsertSchema = z.object({
  intent: z.enum(["create", "update"]),
  tankId: z.string().optional(),
  code: z
    .string({ error: "Enter a tank code." })
    .trim()
    .min(1, "Enter a tank code.")
    .transform(normalizeTankCode)
    .pipe(z.string().min(1, "Enter a tank code.")),
  product: z
    .string({ error: "Enter a product." })
    .trim()
    .min(1, "Enter a product."),
  capacityKg: z.coerce
    .number({ error: "Enter capacity (kg)." })
    .int("Capacity must be a whole number.")
    .positive("Capacity must be greater than zero."),
  lowLimitKg: optionalLimitKg,
  highLimitKg: optionalLimitKg,
  sortOrder: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: "Enter a sort order." })
      .int("Sort order must be a whole number.")
      .default(0),
  ),
  isActive: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
    .optional()
    .transform((value) => value === "on" || value === "true" || value === "1"),
});

export type TankUpsertValue = z.infer<typeof tankUpsertSchema>;
