import type { AdaptedActivity, AdaptedQuestion } from "./activity";

export interface ActivityBlock {
  readonly kind: "title" | "paragraph" | "step" | "question" | "option";
  readonly text: string;
  readonly prefix?: string;
  readonly literal?: boolean;
}

export function optionLetter(index: number): string {
  const letter = String.fromCharCode(97 + (index % 26));
  return index < 26 ? letter : optionLetter(Math.floor(index / 26) - 1) + letter;
}

export function optionLabel(question: Pick<AdaptedQuestion, "optionLabels">, index: number) {
  return question.optionLabels?.[index] ?? optionLetter(index);
}

export function customOptionLabels(labels: string[]): string[] | undefined {
  return labels.some((label, index) => label !== optionLetter(index)) ? labels : undefined;
}

export function activityOutline(activity: AdaptedActivity): ActivityBlock[] {
  const blocks: ActivityBlock[] = [{ kind: "title", text: activity.title }];
  for (const text of activity.passage) blocks.push({ kind: "paragraph", text });

  activity.instructions.forEach((text, index) => {
    blocks.push({ kind: "step", text, prefix: `${index + 1}.` });
  });

  for (const question of activity.questions) {
    blocks.push({
      kind: "question",
      text: question.statement,
      prefix: `${question.number})`,
    });
    question.options?.forEach((text, index) => {
      blocks.push({
        kind: "option", text, prefix: `${optionLabel(question, index)})`,
        literal: question.literalOptions,
      });
    });
  }

  return blocks;
}
