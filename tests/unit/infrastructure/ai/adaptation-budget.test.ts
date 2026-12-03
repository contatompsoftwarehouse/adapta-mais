import { describe, expect, it } from "vitest";
import {
  releaseAdaptation,
  reserveAdaptation,
} from "@/infrastructure/ai/adaptation-budget";

describe("orçamento da adaptação", () => {
  const limits = { daily: 2, concurrent: 1 };
  const now = 1_000;

  it("contabiliza adaptações concluídas e renova o orçamento no dia seguinte", () => {
    const first = reserveAdaptation(undefined, limits, now);
    if (!("lease" in first)) throw new Error("A primeira reserva deveria ser aceita.");
    expect(reserveAdaptation(first.state, limits, now)).toEqual({ retryAfter: 10 });
    const second = reserveAdaptation(
      releaseAdaptation(first.state, first.lease),
      limits,
      now,
    );
    if (!("lease" in second)) throw new Error("A segunda reserva deveria ser aceita.");
    expect(reserveAdaptation(second.state, limits, now)).toEqual({ retryAfter: 86_399 });
    expect(reserveAdaptation(second.state, limits, 86_400_000)).toHaveProperty("lease");
  });

  it("expira a vaga de uma requisição interrompida e preserva o consumo diário", () => {
    const first = reserveAdaptation(undefined, limits, now);
    if (!("lease" in first)) throw new Error("A primeira reserva deveria ser aceita.");
    expect(releaseAdaptation(first.state, "inexistente")).toBeUndefined();
    const second = reserveAdaptation(first.state, limits, now + 66_000);
    expect(second).toMatchObject({ state: { admissions: 2 } });
  });
});
