import { describe, expect, it } from "vitest";
import { formatActivity } from "@/core/domain/format-activity";
import { activityToPlainText } from "@/core/domain/activity-text";

describe("formatActivity", () => {
  it("preserva questões e alternativas sem letras duplicadas", () => {
    const result = formatActivity([
      "Ciclo da água",
      "Leia o texto.",
      "1) O que acontece primeiro?",
      "(a) Evaporação",
      "(b) Condensação",
      "2) Explique a chuva.",
    ].join("\n"));

    expect(result.questions).toEqual([
      {
        number: 1,
        statement: "O que acontece primeiro?",
        options: ["Evaporação", "Condensação"],
      },
      { number: 2, statement: "Explique a chuva." },
    ]);
  });

  it("mantém texto antes das questões como texto-base", () => {
    const result = formatActivity("O Sol aquece a água do oceano.\n1) Onde começa o ciclo?");

    expect(result.passage.join(" ")).toContain("O Sol aquece a água do oceano.");
  });

  it("preserva as letras de alternativas com lacunas e quebra de linha", () => {
    const result = formatActivity("1) Escolha.\nA) Água\nc) Terra\nou areia.");

    expect(result.questions[0].optionLabels).toEqual(["A", "c"]);
    expect(activityToPlainText(result, true)).toContain("A) Água\n   c) Terra\nou areia.");
  });

  it("mantém o texto integral se a estrutura ultrapassa o limite do exportador", () => {
    const source = Array.from({ length: 2_001 }, () => "Linha.").join("\n");
    expect(formatActivity(source).passage).toEqual([source]);
  });
});
