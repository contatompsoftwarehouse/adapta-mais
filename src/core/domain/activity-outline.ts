import type { AdaptedActivity } from "./activity";

export interface ActivityBlock {
  readonly kind: "title" | "heading" | "paragraph" | "step" | "question" | "option";
  readonly text: string;
  readonly prefix?: string;
}

export function optionLetter(index: number): string {
  const letter = String.fromCharCode(97 + (index % 26));
  return index < 26 ? letter : optionLetter(Math.floor(index / 26) - 1) + letter;
}

export function activityOutline(activity: AdaptedActivity): ActivityBlock[] {
  const blocks: ActivityBlock[] = [{ kind: "title", text: activity.title }];
  for (const text of activity.passage) blocks.push({ kind: "paragraph", text });

  if (activity.instructions.length) {
    blocks.push({ kind: "heading", text: "O que fazer" });
    activity.instructions.forEach((text, index) => {
      blocks.push({ kind: "step", text, prefix: `${index + 1}.` });
    });
  }

  if (activity.questions.length) blocks.push({ kind: "heading", text: "Questões" });
  for (const question of activity.questions) {
    blocks.push({
      kind: "question",
      text: question.statement,
      prefix: `${question.number})`,
    });
    question.options?.forEach((text, index) => {
      blocks.push({ kind: "option", text, prefix: `${optionLetter(index)})` });
    });
  }

  return blocks;
}
