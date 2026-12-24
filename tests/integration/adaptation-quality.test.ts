import { expect, it, vi } from "vitest";
import { AiProviderError } from "@/core/domain/errors";
import { listProfiles } from "@/core/profiles";
import { GeminiActivityAdapter } from "@/infrastructure/ai/gemini-activity-adapter";
import { ResilientTextGenerator } from "@/infrastructure/ai/resilient-text-generator";

const sourceText = "1. Retire 5 de 12. Quanto sobra?\na) 7\nb) 8";
const options = { maxAttemptsPerGenerator: 1, baseDelayMs: 0 };
function response(statement: string) {
  return JSON.stringify({
    title: "Subtração",
    passage: [],
    instructions: ["Leia a pergunta."],
    questions: [{ number: 1, statement, options: ["7", "8"] }],
  });
}

it.each(listProfiles())(
  "$label usa a reserva se o modelo trocar um operando",
  async (profile) => {
    const invalid = vi.fn().mockResolvedValue(response("Retire 6 de 12."));
    const valid = vi
      .fn()
      .mockResolvedValue(response("[[Retire]] 5 de 12. Quanto sobra?"));
    const generator = new ResilientTextGenerator(
      [{ generateJson: invalid }, { generateJson: valid }],
      options,
    );
    const result = await new GeminiActivityAdapter(generator).adapt({
      sourceText,
      profile,
    });
    expect(invalid).toHaveBeenCalledOnce();
    expect(valid).toHaveBeenCalledOnce();
    expect(valid.mock.calls[0][0].systemInstruction).toContain(
      profile.content.guidelines[0],
    );
    expect(result.questions[0].options).toEqual(["7", "8"]);
    expect(result.questions[0].statement.includes("[[Retire]]")).toBe(
      profile.content.highlightKeywords,
    );
  },
);

it("recusa conteúdo inválido quando a reserva também falha", async () => {
  const generator = new ResilientTextGenerator(
    [
      { generateJson: async () => response("Retire 5 de 12. Gabarito: A") },
      {
        generateJson: async () => {
          throw new Error("indisponível");
        },
      },
    ],
    options,
  );
  await expect(
    new GeminiActivityAdapter(generator).adapt({
      sourceText,
      profile: listProfiles()[0],
    }),
  ).rejects.toBeInstanceOf(AiProviderError);
});
