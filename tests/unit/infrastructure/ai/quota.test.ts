import { describe, expect, it, vi } from "vitest";
import { toErrorResponse } from "@/app/api/error-response";
import { AiQuotaError } from "@/core/domain/errors";
import { createAttemptGuard } from "@/infrastructure/ai/attempt-guard";
import { reserveAttempt } from "@/infrastructure/ai/quota-policy";
import { ResilientTextGenerator } from "@/infrastructure/ai/resilient-text-generator";
import { TransientGenerationError } from "@/infrastructure/ai/text-generator";

const limits = { perMinute: 1, perDay: 3, dailyCents: 20, attemptCents: 10 };

describe("controle do uso da IA", () => {
  it("respeita o teto diário entre clientes e avisa uma única vez aos 80%", () => {
    const state = {};
    const policy = { ...limits, perDay: 5, dailyCents: 100 };
    const decisions = Array.from({ length: 6 }, (_, i) =>
      reserveAttempt(state, String(i), policy, 0),
    );
    expect(decisions.filter((result) => result.alert)).toHaveLength(1);
    expect(decisions[3].alert).toBe(true);
    expect(decisions[4].retryAfter).toBe(0);
    expect(decisions[5].retryAfter).toBe(86400);
  });

  it("recusa a reserva se o saldo restante for insuficiente", () => {
    const state = {};
    const policy = { ...limits, dailyCents: 9 };
    expect(reserveAttempt(state, "a", policy, 0).retryAfter).toBe(86400);
    expect(state).toMatchObject({ attempts: 0, reservedCents: 0 });
  });

  it("bloqueia a chamada quando o Worker não consegue acessar a cota", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORKER_BUILD", "true");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(createAttemptGuard(limits)()).rejects.toMatchObject({
        code: "AI_QUOTA_UNAVAILABLE",
        httpStatus: 503,
      });
    } finally {
      log.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it("separa clientes e preserva a reserva diária ao mudar de minuto", () => {
    const state = {};
    const reserve = (client: string, time: number) =>
      reserveAttempt(state, client, limits, time);
    expect(reserve("a", 0).retryAfter).toBe(0);
    expect(reserve("a", 1000).retryAfter).toBe(59);
    expect(reserve("b", 1000).alert).toBe(true);
    expect(reserve("a", 60000).retryAfter).toBe(86340);
    expect(reserve("a", 86400000).retryAfter).toBe(0);
  });

  it("interrompe novas tentativas e reservas antes da chamada externa", async () => {
    const generateJson = vi.fn().mockRejectedValue(new TransientGenerationError());
    const fallback = vi.fn();
    const generator = new ResilientTextGenerator(
      [{ generateJson }, { generateJson: fallback }],
      {
        maxAttemptsPerGenerator: 2,
        baseDelayMs: 0,
        reserveAttempt: createAttemptGuard({ ...limits, perDay: 1 }),
      },
    );
    await expect(
      generator.generateJson({ prompt: "texto", systemInstruction: "teste" }),
    ).rejects.toBeInstanceOf(AiQuotaError);
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("devolve o intervalo de espera sem permitir cache", () => {
    const response = toErrorResponse(new AiQuotaError(15));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("15");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
