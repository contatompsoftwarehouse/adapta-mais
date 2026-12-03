import { describe, expect, it } from "vitest";
import { createActivityDraft } from "@/core/domain/activity-editor";
import { formatActivity } from "@/core/domain/format-activity";
import {
  addResponseDirection,
  moveParagraphToInstructions,
  splitBlocksIntoSentences,
  wordsForHighlighting,
} from "@/core/domain/activity-revision";
import { passageEmphasis } from "@/core/domain/rich-text";

describe("revisão guiada", () => {
  it("divide parágrafos preservando palavras e pontuação", () => {
    expect(splitBlocksIntoSentences(["A água evapora. O vapor sobe."])).toEqual([
      "A água evapora.",
      "O vapor sobe.",
    ]);
  });

  it("destaca somente palavras inteiras escolhidas, até duas por frase", () => {
    const paragraph = "Água, gelo e vapor. Água-viva é outro termo. [[Importante]]";
    const selected = wordsForHighlighting("água, gelo, vapor, termo ausente", [
      paragraph,
    ]);
    const segments = passageEmphasis(paragraph, selected);
    expect(segments.filter(({ bold }) => bold).map(({ text }) => text)).toEqual([
      "Água",
      "gelo",
      "Água",
      "termo",
    ]);
    expect(segments.map(({ text }) => text).join("")).toBe(paragraph);
  });

  it("move o trecho escolhido para passos sem alterar as questões", () => {
    const draft = createActivityDraft(
      formatActivity(
        "A água muda de estado.\nLeia o texto. Observe a imagem.\n4) Qual é o tema?",
      ),
    );
    const patch = moveParagraphToInstructions(draft, 1);
    expect(patch).toEqual({
      passage: ["A água muda de estado."],
      instructions: ["Leia o texto.", "Observe a imagem."],
    });
    expect({ ...draft, ...patch }.questions).toBe(draft.questions);
  });

  it("anexa a orientação somente à questão escolhida e evita conflito com orientação existente", () => {
    const draft = createActivityDraft(
      formatActivity("1) Primeira questão.\n2) Segunda questão.\na) Água"),
    );
    const patch = addResponseDirection(draft, 1, " Marque uma alternativa. ");
    expect(patch?.questions?.[0]).toBe(draft.questions[0]);
    expect(patch?.questions?.[1]).toMatchObject({
      statement: "Segunda questão.\nComo responder: Marque uma alternativa.",
      options: ["Água"],
    });
    expect(addResponseDirection({ ...draft, ...patch }, 1, "Circule.")).toBeUndefined();
  });
});
