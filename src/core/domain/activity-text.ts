import type { AdaptedActivity } from "./activity";
import { optionLetter } from "./activity-outline";
import { stripEmphasis } from "./rich-text";

export function activityToPlainText(
  activity: AdaptedActivity,
  formattedOnly = false,
): string {
  const plain = formattedOnly ? (text: string) => text : stripEmphasis;
  const blocks: string[] = [plain(activity.title)];

  if (activity.passage.length > 0) {
    blocks.push(activity.passage.map(plain).join("\n\n"));
  }

  if (activity.instructions.length > 0) {
    const steps = activity.instructions.map(
      (instruction, index) => `${index + 1}. ${plain(instruction)}`,
    );
    blocks.push(["O que fazer", ...steps].join("\n"));
  }

  const questions = activity.questions.map((question) => {
    const lines = [`${question.number}) ${plain(question.statement)}`];
    question.options?.forEach((option, index) => {
      lines.push(`   ${optionLetter(index)}) ${plain(option)}`);
    });
    return lines.join("\n");
  });
  if (questions.length) blocks.push(["Questões", ...questions].join("\n\n"));

  return blocks.join("\n\n");
}
