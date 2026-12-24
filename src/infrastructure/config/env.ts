import { z } from "zod";

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);
const aiEnvSchema = z.object({
  AI_ATTEMPTS_PER_MINUTE: z.coerce.number().int().min(1).max(100).default(6),
  AI_ATTEMPTS_PER_DAY: z.coerce.number().int().min(0).max(1000).default(100),
  AI_DAILY_BUDGET_CENTS: z.coerce.number().int().nonnegative().default(500),
  AI_ATTEMPT_RESERVE_CENTS: z.coerce.number().int().positive().default(10),
  GEMINI_API_KEY: optionalSecret,
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.6-flash"),
  GEMINI_FALLBACK_MODEL: z
    .string()
    .trim()
    .default("gemini-3.5-flash-lite")
    .transform((value) => value || undefined),
  OPENAI_API_KEY: optionalSecret,
  OPENAI_FALLBACK_MODEL: z.string().trim().min(1).default("gpt-4.1-mini"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(100).max(50_000).default(15_000),
  AI_TOTAL_TIMEOUT_MS: z.coerce.number().int().min(100).max(50_000).default(40_000),
  AI_CACHE_TTL_MS: z.coerce.number().int().min(0).max(600_000).default(0),
  AI_CACHE_MAX_ENTRIES: z.coerce.number().int().min(1).max(256).default(64),
});

export function getAiEnv() {
  return aiEnvSchema.parse(process.env);
}
