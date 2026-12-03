import type { ActivityDraft } from "./activity-editor";
import { extractHighlightWords, splitSentences } from "./rich-text";

export type RevisionPatch = Partial<
  Pick<ActivityDraft, "passage" | "instructions" | "questions" | "highlightWords">
>;

export function splitBlocksIntoSentences(blocks: string[]) {
  return blocks.flatMap((block) => {
    const sentences = splitSentences(block);
    return sentences.length > 1 ? sentences : [block];
  });
}

export function moveParagraphToInstructions(
  draft: ActivityDraft,
  index: number,
): RevisionPatch | undefined {
  const command = draft.passage[index]?.trim();
  if (!command) return;
  return {
    passage: draft.passage.filter((_, itemIndex) => itemIndex !== index),
    instructions: [...draft.instructions, ...splitSentences(command)],
  };
}

export function wordsForHighlighting(text: string, passage: readonly string[]) {
  const present = new Set(extractHighlightWords(passage.join("\n")));
  return [...new Set(extractHighlightWords(text))]
    .filter((word) => word.length <= 80 && present.has(word))
    .slice(0, 12);
}

export function addResponseDirection(
  draft: ActivityDraft,
  index: number,
  direction: string,
): RevisionPatch | undefined {
  const question = draft.questions[index];
  const text = direction.trim();
  if (!text || !question?.statement.trim()) return;
  const instruction = `Como responder: ${text}`;
  if (hasResponseDirection(question.statement)) return;
  return {
    questions: draft.questions.map((entry, itemIndex) =>
      itemIndex === index
        ? { ...entry, statement: `${entry.statement.trimEnd()}\n${instruction}` }
        : entry,
    ),
  };
}

export function hasResponseDirection(statement: string) {
  return /^\s*Como responder\s*:/im.test(statement);
}
