import { MAX_INPUT_CHARS } from "@/core/domain/activity-limits";
import type { ActivityAdapter } from "@/core/ports/activity-adapter.port";
import { AdaptActivityUseCase } from "@/core/use-cases/adapt-activity";
import { CachedActivityAdapter } from "./ai/cached-activity-adapter";
import { GeminiActivityAdapter } from "./ai/gemini-activity-adapter";
import { GeminiTextGenerator } from "./ai/gemini-text-generator";
import { OpenAiTextGenerator } from "./ai/openai-text-generator";
import { ResilientTextGenerator } from "./ai/resilient-text-generator";
import type { JsonTextGenerator } from "./ai/text-generator";
import { recordAttempt } from "./monitoring";
import { getAiEnv } from "./config/env";
import { createAttemptGuard } from "./ai/attempt-guard";

let adaptation: AdaptActivityUseCase | undefined;

export function createAdaptActivityUseCase(): AdaptActivityUseCase {
  if (adaptation) return adaptation;
  const env = getAiEnv();
  const generators: JsonTextGenerator[] = [];
  if (env.GEMINI_API_KEY)
    generators.push(new GeminiTextGenerator(env.GEMINI_API_KEY, env.GEMINI_MODEL));
  if (env.OPENAI_API_KEY)
    generators.push(
      new OpenAiTextGenerator(env.OPENAI_API_KEY, env.OPENAI_FALLBACK_MODEL),
    );
  if (
    env.GEMINI_API_KEY &&
    env.GEMINI_FALLBACK_MODEL &&
    env.GEMINI_FALLBACK_MODEL !== env.GEMINI_MODEL
  ) {
    generators.push(
      new GeminiTextGenerator(env.GEMINI_API_KEY, env.GEMINI_FALLBACK_MODEL),
    );
  }

  const generator = new ResilientTextGenerator(generators, {
    onAttempt: process.env.AI_METRICS === "false" ? undefined : recordAttempt,
    reserveAttempt: createAttemptGuard({
      perMinute: env.AI_ATTEMPTS_PER_MINUTE,
      perDay: env.AI_ATTEMPTS_PER_DAY,
      dailyCents: env.AI_DAILY_BUDGET_CENTS,
      attemptCents: env.AI_ATTEMPT_RESERVE_CENTS,
    }),
    maxAttemptsPerGenerator: 2,
    baseDelayMs: 500,
    totalTimeoutMs: env.AI_TOTAL_TIMEOUT_MS,
    attemptTimeoutMs: env.GEMINI_TIMEOUT_MS,
  });

  let adapter: ActivityAdapter = new GeminiActivityAdapter(generator);
  if (env.AI_CACHE_TTL_MS > 0) {
    adapter = new CachedActivityAdapter(
      adapter,
      env.AI_CACHE_TTL_MS,
      env.AI_CACHE_MAX_ENTRIES,
    );
  }
  adaptation = new AdaptActivityUseCase(adapter, MAX_INPUT_CHARS);
  return adaptation;
}
