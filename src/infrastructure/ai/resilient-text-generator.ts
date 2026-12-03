import { setTimeout as delay } from "node:timers/promises";
import {
  TransientGenerationError,
  type JsonGenerationRequest,
  type JsonTextGenerator,
} from "./text-generator";

export interface ResilienceOptions {
  readonly maxAttemptsPerGenerator: number;
  readonly baseDelayMs: number;
  readonly totalTimeoutMs?: number;
  readonly attemptTimeoutMs?: number;
  readonly sleep?: (ms: number) => Promise<void>;
}

export class ResilientTextGenerator implements JsonTextGenerator {
  constructor(
    private readonly generators: readonly JsonTextGenerator[],
    private readonly options: ResilienceOptions,
  ) {}

  async generateJson(request: JsonGenerationRequest): Promise<string> {
    const {
      maxAttemptsPerGenerator,
      baseDelayMs,
      totalTimeoutMs = 45_000,
      attemptTimeoutMs,
      sleep,
    } = this.options;
    const deadline = Date.now() + totalTimeoutMs;
    const budget = AbortSignal.timeout(totalTimeoutMs);
    const signal = request.signal ? AbortSignal.any([request.signal, budget]) : budget;
    let lastError: unknown;

    for (const [index, generator] of this.generators.entries()) {
      for (let attempt = 1; attempt <= maxAttemptsPerGenerator; attempt++) {
        signal.throwIfAborted();
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error("Tempo total da adaptação esgotado.");
        const share = Math.max(
          1,
          Math.floor(remaining / (this.generators.length - index)),
        );
        const attemptSignal = AbortSignal.any([
          signal,
          AbortSignal.timeout(Math.min(attemptTimeoutMs ?? share, share)),
        ]);
        try {
          const result = await this.generateWithinAttempt(generator, {
            ...request,
            signal: attemptSignal,
          });
          request.validateJson?.(result);
          if (index > 0 && process.env.AI_METRICS === "true") {
            console.info(JSON.stringify({ event: "adaptation_fallback", providerPosition: index + 1 }));
          }
          return result;
        } catch (error) {
          lastError = error;
          if (attemptSignal.aborted || !(error instanceof TransientGenerationError))
            break;

          const backoff = baseDelayMs * 2 ** (attempt - 1);
          if (attempt >= maxAttemptsPerGenerator || backoff >= share) break;
          await (sleep ? sleep(backoff) : delay(backoff, undefined, { signal }));
        }
      }
    }

    throw lastError ?? new Error("Nenhum gerador de IA configurado.");
  }

  private async generateWithinAttempt(
    generator: JsonTextGenerator,
    request: JsonGenerationRequest & { signal: AbortSignal },
  ) {
    const { signal } = request;
    signal.throwIfAborted();
    let cancel: () => void = () => undefined;
    const abort = new Promise<never>((_, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
    });
    try {
      return await Promise.race([generator.generateJson(request), abort]);
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }
}
