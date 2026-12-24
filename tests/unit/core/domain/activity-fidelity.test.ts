import { expect, it } from "vitest";
import { preservesActivity } from "@/core/domain/activity-fidelity";
import { privacyWarning } from "@/core/domain/activity-privacy";

const original = "1) Quanto é 12 - 5?\na) sete\nb) oito";
function activity(statement: string, options = ["sete", "oito"]) {
  return {
    title: "Matemática",
    passage: [],
    instructions: [],
    questions: [{ number: 1, statement, options }],
  };
}

it("aceita nova redação e ênfase sem alterar a questão", () => {
  expect(preservesActivity(original, activity("[[Calcule]] 12 - 5."))).toBe(true);
});

it.each([
  "Calcule 5 - 12.",
  "Calcule 12 - 4.",
  "Calcule 12 - 5 = 7.",
  "12 - 5. Gabarito: A",
  "12 - 5. A resposta correta é sete.",
])("recusa alteração ou solução em %s", (statement) => {
  expect(preservesActivity(original, activity(statement))).toBe(false);
});

it("rejeita a troca de alternativas e a introdução de valores", () => {
  expect(preservesActivity(original, activity("12 - 5", ["oito", "sete"]))).toBe(false);
  expect(preservesActivity("texto", activity("Quanto é 2 + 2?", []))).toBe(false);
});

it.each(["aluno@example.org", "CPF: 00000000000", "000.000.000-00", "(11) 90000-0000"])(
  "alerta para identificador sem repeti-lo no aviso",
  (value) => {
    const message = privacyWarning(value);
    expect(message).toBeDefined();
    expect(message).not.toContain(value);
  },
);

it("permite problemas com quantidades comuns", () => {
  expect(privacyWarning("Calcule 1.200,50 + 25% de 30.")).toBeUndefined();
});
