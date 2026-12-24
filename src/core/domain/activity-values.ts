import type { AdaptedActivity } from "./activity";
import { sourceActivityStructure } from "./activity-patterns";

const VALUE = /(?<![\p{L}\p{N}])[-−]?\d+(?:[.,]\d+)*(?:%|º|ª)?/gu;

export function activityValues(text: string) {
  return Array.from(text.matchAll(VALUE), ([value]) => value.replace("−", "-"));
}

export function missingSourceValues(original: string, adaptation: AdaptedActivity) {
  const { introduction, questions } = sourceActivityStructure(original);
  const before = [
    ...introduction,
    ...questions.flatMap(({ statement, options }) => [
      statement,
      ...options.map(({ text }) => text),
    ]),
  ];
  const after = [
    adaptation.title,
    ...adaptation.passage,
    ...adaptation.instructions,
    ...adaptation.questions.flatMap(({ statement, options }) => [
      statement,
      ...(options ?? []),
    ]),
  ];
  const present = new Set(activityValues(after.join("\n")));
  return [...new Set(activityValues(before.join("\n")))].filter(
    (value) => !present.has(value),
  );
}
