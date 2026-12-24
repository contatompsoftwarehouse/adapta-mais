import { describe, expect, it } from "vitest";
import { AiProviderError } from "@/core/domain/errors";
import { getProfile } from "@/core/profiles";
import { GeminiActivityAdapter } from "@/infrastructure/ai/gemini-activity-adapter";
import type { JsonTextGenerator } from "@/infrastructure/ai/text-generator";

const dyslexia = getProfile("dyslexia");
const autism = getProfile("autism");

function adapterReturning(response: string | Error) {
  const generator: JsonTextGenerator = {
    generateJson: async () => {
      if (response instanceof Error) throw response;
      return response;
    },
  };
  return new GeminiActivityAdapter(generator);
}

const validResponse = JSON.stringify({
  title: "Ciclo da água",
  passage: ["O Sol aquece a água."],
  instructions: ["Leia o texto."],
  questions: [
    {
      number: 1,
      statement: "**Explique** o que é o ciclo da água.",
      options: ["a) Evaporação", "b) Condensação"],
    },
    { number: 2, statement: "Escreva uma frase.", options: null },
  ],
  teacherNotes: "Nota com [[destaque]].",
});

describe("GeminiActivityAdapter", () => {
  it("converte a resposta válida para o domínio", async () => {
    const result = await adapterReturning(validResponse).adapt({
      sourceText: "texto",
      profile: dyslexia,
    });

    expect(result.title).toBe("Ciclo da água");
    expect(result.passage).toEqual(["O Sol aquece a água."]);
    expect(result.questions[1]).not.toHaveProperty("options");
  });

  it("padroniza o destaque quando o perfil usa destaque", async () => {
    const result = await adapterReturning(validResponse).adapt({
      sourceText: "texto",
      profile: dyslexia,
    });

    expect(result.questions[0]?.statement).toBe("[[Explique]] o que é o ciclo da água.");
  });

  it("remove todo destaque quando o perfil não usa destaque", async () => {
    const result = await adapterReturning(validResponse).adapt({
      sourceText: "texto",
      profile: autism,
    });

    expect(result.questions[0]?.statement).toBe("Explique o que é o ciclo da água.");
  });

  it("remove a letra inicial das alternativas", async () => {
    const result = await adapterReturning(validResponse).adapt({
      sourceText: "texto",
      profile: dyslexia,
    });

    expect(result.questions[0]?.options).toEqual(["Evaporação", "Condensação"]);
  });

  it("não deixa destaque nas observações do professor", async () => {
    const result = await adapterReturning(validResponse).adapt({
      sourceText: "texto",
      profile: dyslexia,
    });

    expect(result.teacherNotes).toBe("Nota com destaque.");
  });

  it("aceita resposta sem texto-base", async () => {
    const response = JSON.stringify({
      title: "Questões",
      instructions: [],
      questions: [{ number: 1, statement: "Quanto é 2 + 2?" }],
    });

    const result = await adapterReturning(response).adapt({
      sourceText: "1. Quanto é 2 + 2?",
      profile: dyslexia,
    });

    expect(result.passage).toEqual([]);
  });

  it("rejeita uma saída que muda a quantidade de alternativas", async () => {
    await expect(
      adapterReturning(validResponse).adapt({
        sourceText:
          "1) Explique o ciclo.\na) Evaporação\nb) Condensação\nc) Precipitação\n2) Escreva uma frase.",
        profile: dyslexia,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });

  it("rejeita uma saída que inverte alternativas com a mesma contagem", async () => {
    await expect(
      adapterReturning(validResponse).adapt({
        sourceText: "1) Explique o ciclo.\na) Condensação\nb) Evaporação\n2) Escreva uma frase.",
        profile: dyslexia,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });

  it("mantém letras e texto literal do original em alternativas verificadas", async () => {
    const adapted = {
      title: "Atividade",
      instructions: [],
      questions: [{ number: 1, statement: "Escolha uma opção.", options: ["Água fria", "Vapor"] }],
    };
    const result = await adapterReturning(JSON.stringify(adapted)).adapt({
      sourceText: "1) Escolha uma opção.\na) Água\nfria\nc) Vapor",
      profile: dyslexia,
    });
    expect(result.questions[0]).toMatchObject({
      options: ["Água\nfria", "Vapor"],
      optionLabels: ["a", "c"],
      literalOptions: true,
    });
  });

  it("rejeita alteração de valor numérico no enunciado", async () => {
    const response = JSON.stringify({
      title: "Atividade",
      instructions: [],
      questions: [{ number: 1, statement: "Qual é o valor de 3 + 2?" }],
    });

    await expect(adapterReturning(response).adapt({
      sourceText: "1) Calcule 3 + 7.",
      profile: dyslexia,
    })).rejects.toBeInstanceOf(AiProviderError);
  });

  it("mantém no máximo duas palavras em destaque por frase", async () => {
    const result = await adapterReturning(
      JSON.stringify({
        title: "Atividade",
        passage: [],
        instructions: [],
        questions: [
          {
            number: 1,
            statement: "[[Leia]] [[cada item]] e [[responda]]. [[Revise]] o resultado.",
          },
        ],
      }),
    ).adapt({ sourceText: "1) Leia e responda.", profile: dyslexia });
    expect(result.questions[0].statement).toBe(
      "[[Leia]] cada item e [[responda]]. [[Revise]] o resultado.",
    );
  });

  it("falha com AiProviderError quando o JSON é inválido", async () => {
    await expect(
      adapterReturning("isto não é json").adapt({
        sourceText: "texto",
        profile: dyslexia,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });

  it("falha com AiProviderError quando a estrutura não confere", async () => {
    await expect(
      adapterReturning(JSON.stringify({ title: "Sem questões" })).adapt({
        sourceText: "texto",
        profile: dyslexia,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });

  it("encapsula erros do provedor", async () => {
    await expect(
      adapterReturning(new Error("quota exceeded")).adapt({
        sourceText: "texto",
        profile: dyslexia,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });

  it("rejeita questões com números duplicados", async () => {
    await expect(
      adapterReturning(
        JSON.stringify({
          title: "Atividade",
          passage: [],
          instructions: [],
          questions: [
            { number: 1, statement: "Primeira pergunta." },
            { number: 1, statement: "Segunda pergunta." },
          ],
        }),
      ).adapt({ sourceText: "1) Primeira pergunta.\n2) Segunda pergunta.", profile: dyslexia }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });
});
