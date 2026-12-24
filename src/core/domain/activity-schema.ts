import { z } from "zod";
import { LEARNING_PROFILE_IDS } from "./learning-profile";

const line = z
  .string()
  .min(1)
  .max(30_000)
  .refine(
    (value) =>
      value === value.toWellFormed() &&
      !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(value),
  );
export const activitySchema = z.object({
  title: line,
  passage: z.array(line).max(2_000),
  instructions: z.array(line).max(2_000),
  questions: z
    .array(
      z.object({
        number: z.number().int().nonnegative().max(9_999),
        statement: line,
        options: z.array(line).max(200).optional(),
        optionLabels: z.array(z.string().regex(/^[a-z]{1,2}$/i)).max(200).optional(),
        literalOptions: z.boolean().optional(),
      }).refine((question) =>
        question.optionLabels === undefined || question.optionLabels.length === question.options?.length,
      ),
    )
    .max(2_000),
  teacherNotes: line.optional(),
  highlightWords: z.array(z.string().min(1).max(80)).max(12).optional(),
  manualRevision: z.boolean().optional(),
});

export const visualRulesSchema = z.object({
  fontFamily: z.string(),
  fontSizePt: z.number().positive(),
  lineSpacing: z.number().positive(),
  backgroundHex: z.string(),
  textHex: z.string(),
  alignment: z.enum(["left", "center"]),
});

export const adaptResultSchema = z.object({
  activity: activitySchema,
  profile: z.object({
    id: z.enum(LEARNING_PROFILE_IDS),
    label: z.string(),
    visual: visualRulesSchema,
  }),
});
