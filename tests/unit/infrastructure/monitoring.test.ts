import { afterEach, expect, it, vi } from "vitest";
import { monitorAdaptation, recordAttempt } from "@/infrastructure/monitoring";
import { ResilientTextGenerator } from "@/infrastructure/ai/resilient-text-generator";
import { createAttemptGuard } from "@/infrastructure/ai/attempt-guard";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("mede falha e sucesso da reserva sem registrar texto nem resposta", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const generator = new ResilientTextGenerator(
    [
      {
        generateJson: async () => {
          throw new Error("privado");
        },
      },
      { generateJson: async () => "privado" },
    ],
    { maxAttemptsPerGenerator: 1, baseDelayMs: 0, onAttempt: recordAttempt },
  );
  await generator.generateJson({ prompt: "privado", systemInstruction: "privado" });
  expect(log.mock.calls.map(([metric]) => metric)).toMatchObject([
    { event: "ai.attempt", fallback: false, outcome: "failure" },
    { event: "ai.attempt", fallback: true, outcome: "success" },
  ]);
  expect(JSON.stringify(log.mock.calls)).not.toContain("privado");
});

it("sinaliza erro sem expor a resposta", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = new Response("privado", { status: 502 });
  expect(await monitorAdaptation(async () => response)).toBe(response);
  expect(error).toHaveBeenCalledWith({
    event: "ai.request",
    status: 502,
    durationMs: expect.any(Number),
  });
});

it("alerta em 30 segundos e na recusa por cota", async () => {
  vi.useFakeTimers();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await monitorAdaptation(async () => {
    vi.advanceTimersByTime(30000);
    return new Response();
  });
  await monitorAdaptation(async () => new Response(null, { status: 429 }));
  expect(warn).toHaveBeenCalledTimes(2);
});

it("registra consumo acumulado e alerta aos 80%", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const reserve = createAttemptGuard({
    perDay: 5,
    perMinute: 6,
    dailyCents: 50,
    attemptCents: 10,
  });
  for (let i = 0; i < 5; i++) await reserve();
  expect(info).toHaveBeenLastCalledWith({
    event: "ai.usage",
    attempts: 5,
    reservedCents: 50,
  });
  expect(warn).toHaveBeenCalledExactlyOnceWith("[AI_QUOTA_80_PERCENT]");
});
