import { describe, expect, it } from "vitest";
import {
  createActivityDraft,
  validateActivityDraft,
} from "@/core/domain/activity-editor";

describe("activity editor domain", () => {
  it("cria uma cópia independente para edição", () => {
    const activity = {
      title: "Ciclo da água",
      passage: ["A água circula."],
      instructions: ["Leia o texto."],
      questions: [{ number: 1, statement: "O que é evaporação?", options: ["Água vira vapor", "Chove"] }],
    };

    const draft = createActivityDraft(activity);
    draft.passage[0] = "Texto alterado";

    expect(activity.passage[0]).toBe("A água circula.");
  });

  it("valida e normaliza uma edição completa", () => {
    const result = validateActivityDraft({
      title: "  Ciclo da água  ",
      passage: [" A água circula. "],
      instructions: [" Leia o texto. "],
      questions: [{ number: 1, statement: " O que é evaporação? ", options: [" Água vira vapor ", " Chove "] }],
      teacherNotes: " Revise os termos científicos. ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.activity.title).toBe("Ciclo da água");
      expect(result.activity.questions[0].options).toEqual(["Água vira vapor", "Chove"]);
    }
  });

  it("rejeita números de questão duplicados", () => {
    const result = validateActivityDraft({
      title: "Atividade",
      passage: [],
      instructions: [],
      questions: [
        { number: 1, statement: "Primeira", options: [] },
        { number: 1, statement: "Segunda", options: [] },
      ],
      teacherNotes: "",
    });

    expect(result).toEqual({
      success: false,
      message: "Não repita o número de uma questão.",
      field: ["questions", 1, "number"],
    });
  });

  it("rejeita alternativas vazias", () => {
    const result = validateActivityDraft({
      title: "Atividade",
      passage: [],
      instructions: [],
      questions: [{ number: 1, statement: "Qual é a resposta?", options: [""] }],
      teacherNotes: "",
    });

    expect(result.success).toBe(false);
  });
});
