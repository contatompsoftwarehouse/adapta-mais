import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/adapt/route";
import { admitAdaptation } from "@/infrastructure/ai/adaptation-admission";
import { createAdaptActivityUseCase } from "@/infrastructure/container";
import { AdaptActivityUseCase } from "@/core/use-cases/adapt-activity";
import { MAX_INPUT_CHARS } from "@/core/domain/activity-limits";

vi.mock("@/infrastructure/ai/adaptation-admission", () => ({ admitAdaptation: vi.fn() }));
vi.mock("@/infrastructure/container", () => ({ createAdaptActivityUseCase: vi.fn() }));

function request(confirmedNoPersonalData = true) {
  return new Request("http://localhost/api/adapt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "Atividade fictícia",
      profileId: "dyslexia",
      confirmedNoPersonalData,
    }),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("admissão de requisições de IA", () => {
  it("rejeita pedidos sem confirmação antes de usar a cota", async () => {
    vi.stubEnv("GEMINI_API_KEY", "chave-sintetica");
    expect((await POST(request(false))).status).toBe(400);
    expect(admitAdaptation).not.toHaveBeenCalled();
    expect(createAdaptActivityUseCase).not.toHaveBeenCalled();
  });

  it("responde com Retry-After quando o orçamento recusa a solicitação", async () => {
    vi.stubEnv("GEMINI_API_KEY", "chave-sintetica");
    vi.mocked(admitAdaptation).mockResolvedValue({ retryAfter: 42 });
    const response = await POST(request());

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(createAdaptActivityUseCase).not.toHaveBeenCalled();
  });

  it("protege o serviço quando a admissão fica indisponível", async () => {
    vi.stubEnv("GEMINI_API_KEY", "chave-sintetica");
    vi.mocked(admitAdaptation).mockRejectedValue(new Error("binding indisponível"));
    expect((await POST(request())).status).toBe(503);
    expect(createAdaptActivityUseCase).not.toHaveBeenCalled();
  });

  it("libera a vaga após uma adaptação", async () => {
    vi.stubEnv("GEMINI_API_KEY", "chave-sintetica");
    const release = vi.fn();
    vi.mocked(admitAdaptation).mockResolvedValue({ release });
    const useCase = new AdaptActivityUseCase(
      {
        adapt: vi
          .fn()
          .mockResolvedValue({
            title: "Teste",
            passage: ["Texto."],
            questions: [],
            instructions: [],
          }),
      },
      MAX_INPUT_CHARS,
    );
    vi.mocked(createAdaptActivityUseCase).mockReturnValue(useCase);

    expect((await POST(request())).status).toBe(200);
    expect(release).toHaveBeenCalledOnce();
  });
});
