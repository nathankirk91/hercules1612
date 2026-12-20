import { z } from "zod";

import {
  isAllowedImageDataUrl,
  MAX_SIGNATURE_DATA_URL_CHARS,
} from "~/lib/image-data-url";
import {
  buildAnswersFromResponses,
  filterQuestionsForContext,
  parseCheckboxAnswer,
  readShiftAnswer,
  resolveInspectionSections,
  sectionSignatureKeysForDefinition,
  sectionSignatureKeysForQuestions,
  sectionSignatureLabel,
  summarizeInspectionAnswers,
  type InspectionDefinition,
} from "~/lib/inspections";

function emptyToUndefined(value: unknown) {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }
  return value;
}

/** Conform may submit list fields as `{ "0": "…" }` — normalize and drop blanks. */
function normalizeStringList(value: unknown): string[] {
  if (value == null) {
    return [];
  }
  const items = Array.isArray(value)
    ? value
    : typeof value === "object"
      ? Object.values(value as Record<string, unknown>)
      : [value];
  return items.map((item) => String(item).trim()).filter(Boolean);
}

export type InspectionSchemaContext = {
  /** Melbourne Mon–Sun week; defaults to true when omitted. */
  isFirstInspectionOfWeek?: boolean;
};

/**
 * Zod schema for Conform client validation (no transform — transforming on
 * onInput revalidation shrinks `responses` and drops unanswered fields).
 */
export function createInspectionFormSchema(
  definition: InspectionDefinition,
  context: InspectionSchemaContext = {},
) {
  const responseShape: Record<string, z.ZodType<string | undefined>> = {};
  const sectionSignatureShape: Record<string, z.ZodType<string | undefined>> =
    {};
  const isFirstInspectionOfWeek = context.isFirstInspectionOfWeek ?? true;

  for (const question of definition.questions) {
    if (question.type === "TEXT") {
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .max(2000, "Keep the answer under 2000 characters.")
          .optional(),
      );
    } else if (question.type === "NUMBER") {
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .regex(/^-?\d+(\.\d+)?$/, "Enter a valid number.")
          .optional(),
      );
    } else if (question.type === "DATE") {
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
          .optional(),
      );
    } else if (question.type === "TIME") {
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .regex(/^\d{2}:\d{2}$/, "Enter a valid 24-hour time.")
          .optional(),
      );
    } else if (question.type === "CHECKBOX") {
      responseShape[question.id] = z.preprocess((value) => {
        if (value == null || value === "") {
          return undefined;
        }
        if (Array.isArray(value)) {
          const joined = value
            .map((item) => String(item).trim())
            .filter(Boolean)
            .join("|");
          return joined || undefined;
        }
        const trimmed = String(value).trim();
        return trimmed || undefined;
      }, z.string().optional());
    } else if (question.type === "YES_NO") {
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        z.enum(["Yes", "No"], { error: "Select Yes or No." }).optional(),
      );
    } else {
      const options = question.options;
      responseShape[question.id] = z.preprocess(
        emptyToUndefined,
        options.length > 0
          ? z
              .enum(options as [string, ...string[]], {
                error: "Select an option.",
              })
              .optional()
          : z.string().min(1, "Select an option.").optional(),
      );
    }
  }

  const managedSections = resolveInspectionSections(definition);
  const signatureShapeKeys =
    managedSections.length > 0 && definition.sections?.length
      ? managedSections.map((section) => section.id)
      : sectionSignatureKeysForQuestions(definition.questions);

  for (const key of signatureShapeKeys) {
    sectionSignatureShape[key] = z.preprocess(
      emptyToUndefined,
      z
        .string()
        .min(1, "Please sign or initial this section.")
        .max(
          MAX_SIGNATURE_DATA_URL_CHARS,
          "That signature is too large to save. Clear it and sign again with a simpler mark.",
        )
        .refine(
          (value) =>
            isAllowedImageDataUrl(value, MAX_SIGNATURE_DATA_URL_CHARS),
          "Please sign or initial this section.",
        )
        .optional(),
    );
  }

  return z
    .object({
      operatorId: z
        .string({ error: "Select who is doing this inspection." })
        .min(1, "Select who is doing this inspection."),
      equipmentRef: z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .min(1, `${definition.equipmentLabel ?? "Equipment"} is required.`)
          .max(80, "Keep the reference under 80 characters.")
          .optional(),
      ),
      notes: z.preprocess(
        emptyToUndefined,
        z
          .string()
          .trim()
          .max(2000, "Notes must be under 2000 characters.")
          .optional(),
      ),
      actions: z.preprocess(
        normalizeStringList,
        z
          .array(
            z.string().max(2000, "Keep each action under 2000 characters."),
          )
          .default([]),
      ),
      sectionSignatures: z.object(sectionSignatureShape).default({}),
      responses: z.object(responseShape),
    })
    .superRefine((value, ctx) => {
      if (definition.fixedEquipmentRef) {
        // Unit is locked on the form; no picker validation needed.
      } else if (definition.equipmentChoices?.length) {
        const allowed = new Set(
          definition.equipmentChoices.map((choice) => choice.value),
        );
        if (!value.equipmentRef || !allowed.has(value.equipmentRef)) {
          ctx.addIssue({
            code: "custom",
            message: `Select ${definition.equipmentLabel ?? "a unit"}.`,
            path: ["equipmentRef"],
          });
        }
      } else if (definition.equipmentLabel && !value.equipmentRef) {
        ctx.addIssue({
          code: "custom",
          message: `${definition.equipmentLabel} is required.`,
          path: ["equipmentRef"],
        });
      }

      const shift = readShiftAnswer(definition.questions, value.responses);
      const applicableQuestions = filterQuestionsForContext(
        definition.questions,
        { shift, isFirstInspectionOfWeek },
      );

      for (const question of applicableQuestions) {
        const answer = value.responses[question.id];
        if (question.required && (answer == null || String(answer).trim() === "")) {
          ctx.addIssue({
            code: "custom",
            message:
              question.type === "TEXT" ||
              question.type === "NUMBER" ||
              question.type === "DATE" ||
              question.type === "TIME"
                ? "Enter an answer."
                : question.type === "CHECKBOX"
                  ? "Select at least one option."
                  : "Select an answer.",
            path: ["responses", question.id],
          });
        }
        if (
          question.type === "CHECKBOX" &&
          answer != null &&
          String(answer).trim() !== ""
        ) {
          const allowed = new Set(question.options);
          const invalid = parseCheckboxAnswer(String(answer)).filter(
            (item) => !allowed.has(item),
          );
          if (invalid.length > 0) {
            ctx.addIssue({
              code: "custom",
              message: "Select valid options only.",
              path: ["responses", question.id],
            });
          }
        }
      }

      for (const key of sectionSignatureKeysForDefinition(
        definition,
        applicableQuestions,
      )) {
        const signature = value.sectionSignatures?.[key];
        if (signature == null || String(signature).trim() === "") {
          ctx.addIssue({
            code: "custom",
            message: `Please sign or initial ${sectionSignatureLabel(key, managedSections)}.`,
            path: ["sectionSignatures", key],
          });
        }
      }
    });
}

/** Full schema including submit transform (answers + summary). */
export function createInspectionSchema(
  definition: InspectionDefinition,
  context: InspectionSchemaContext = {},
) {
  const isFirstInspectionOfWeek = context.isFirstInspectionOfWeek ?? true;

  return createInspectionFormSchema(definition, context).transform((value) => {
    const shift = readShiftAnswer(definition.questions, value.responses);
    const applicableQuestions = filterQuestionsForContext(
      definition.questions,
      { shift, isFirstInspectionOfWeek },
    );
    const responses: Record<string, string> = {};
    for (const question of applicableQuestions) {
      responses[question.id] = String(value.responses[question.id] ?? "");
    }
    const answers = buildAnswersFromResponses(
      { ...definition, questions: applicableQuestions },
      responses,
    );
    const summary = summarizeInspectionAnswers(answers);

    const applicableKeys = sectionSignatureKeysForDefinition(
      definition,
      applicableQuestions,
    );
    const sectionSignatures: Record<string, string> = {};
    for (const key of applicableKeys) {
      sectionSignatures[key] = String(value.sectionSignatures?.[key] ?? "").trim();
    }
    const signature =
      applicableKeys
        .map((key) => sectionSignatures[key])
        .filter(Boolean)
        .at(-1) ?? "";

    return {
      operatorId: value.operatorId,
      equipmentRef: definition.fixedEquipmentRef ?? value.equipmentRef ?? null,
      notes: value.notes ?? null,
      actions: value.actions.map((item) => item.trim()).filter(Boolean),
      sectionSignatures,
      signature,
      responses,
      answers,
      summary,
    };
  });
}

export type InspectionFormValues = z.infer<
  ReturnType<typeof createInspectionSchema>
>;
