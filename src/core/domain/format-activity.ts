import type { AdaptedActivity } from "./activity";
import { customOptionLabels } from "./activity-outline";
import { sourceActivityStructure } from "./activity-patterns";
import { activitySchema } from "./activity-schema";
import { splitSentences } from "./rich-text";
import { normalizeExtractedText } from "./text-normalizer";

function shortBlocks(text: string): string[] {
  const sentences = splitSentences(text);
  const blocks: string[] = [];
  for (let index = 0; index < sentences.length; index += 2) {
    blocks.push(sentences.slice(index, index + 2).join(" "));
  }
  return blocks;
}

export function formatActivity(text: string): AdaptedActivity {
  const { introduction, questions } = sourceActivityStructure(text);

  const activity = {
    title: "Atividade",
    passage: introduction.flatMap(shortBlocks),
    instructions: [],
    questions: questions.map(({ number, statement, options }) => {
      const labels = customOptionLabels(options.map(({ label }) => label));
      return {
        number,
        statement,
        ...(options.length ? { options: options.map(({ text }) => text) } : {}),
        ...(labels ? { optionLabels: labels } : {}),
      };
    }),
    teacherNotes:
      "O texto foi organizado em blocos e recebeu a formatação visual do perfil. A linguagem continua igual à do original.",
  };
  if (activitySchema.safeParse(activity).success) return activity;

  return {
    title: activity.title,
    passage: [normalizeExtractedText(text)],
    instructions: [],
    questions: [],
    teacherNotes: "O texto foi mantido em um bloco. Use o editor para organizar a estrutura.",
  };
}
