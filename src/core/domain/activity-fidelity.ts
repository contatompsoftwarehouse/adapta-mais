import type { AdaptedActivity } from "./activity";
import { sourceActivityStructure, QUESTION_PATTERN } from "./activity-patterns";
import { stripEmphasis } from "./rich-text";

const markers = /\[(?:imagem|gráfico|fórmula|numeração|nota|página \d+ sem texto)\]/g;
const answerKey = /\b(?:gabarito|resposta correta|alternativa correta)\s*(?::|é(?=\s))/iu;

function quantities(text: string) {
  return (text.match(/\d+(?:[.,]\d+)*%?/g) ?? []).join("|");
}

function sameOptions(before: string[], after: readonly string[]) {
  if (before.length !== after.length) return false;
  const normalized = before.map((value) => value.trim().toLowerCase());
  const known = new Set(normalized);
  return after.every((value, index) => {
    const plain = stripEmphasis(value).trim().toLowerCase();
    return (
      quantities(plain) === quantities(before[index]) &&
      (!known.has(plain) || plain === normalized[index])
    );
  });
}

export function preservesActivity(sourceText: string, activity: AdaptedActivity) {
  const { questions, passage, instructions, title } = activity;
  if (!passage.length && !instructions.length && !questions.length) return false;
  const { questions: source } = sourceActivityStructure(sourceText);
  if (source.length) {
    if (source.length !== questions.length) return false;
    if (
      source.some(
        (item, index) =>
          item.number !== questions[index].number ||
          !sameOptions(
            item.options.map((option) => option.text),
            questions[index].options ?? [],
          ),
      )
    )
      return false;
  } else if (new Set(questions.map((item) => item.number)).size !== questions.length) {
    return false;
  }

  const original = sourceText
    .split("\n")
    .map((line) => line.trim().replace(QUESTION_PATTERN, "$2"))
    .join("\n");
  const adapted = stripEmphasis(
    [
      title,
      ...passage,
      ...instructions,
      ...questions.flatMap((item) => [item.statement, ...(item.options ?? [])]),
    ].join("\n"),
  );
  if (answerKey.test(adapted) && !answerKey.test(original)) return false;
  return (
    quantities(original) === quantities(adapted) &&
    (original.match(markers) ?? []).join("|") === (adapted.match(markers) ?? []).join("|")
  );
}
