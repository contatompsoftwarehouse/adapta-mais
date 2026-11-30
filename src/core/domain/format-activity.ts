import type { AdaptedActivity } from "./activity";
import { normalizeExtractedText } from "./text-normalizer";
import { OPTION_PATTERN, QUESTION_PATTERN } from "./activity-patterns";

const segmenter = new Intl.Segmenter("pt-BR", { granularity: "sentence" });

function shortBlocks(text: string): string[] {
  const sentences = Array.from(segmenter.segment(text), ({ segment }) => segment.trim());
  const blocks: string[] = [];
  for (let index = 0; index < sentences.length; index += 2) {
    blocks.push(sentences.slice(index, index + 2).join(" "));
  }
  return blocks;
}

export function formatActivity(text: string): AdaptedActivity {
  const passage: string[] = [];
  type Question = { number: number; statement: string; options: string[] };
  const questions: Question[] = [];
  let current: Question | undefined;

  for (const raw of normalizeExtractedText(text).split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const question = QUESTION_PATTERN.exec(line);
    const option = OPTION_PATTERN.exec(line);
    if (question) {
      current = { number: Number(question[1]), statement: question[2], options: [] };
      questions.push(current);
    } else if (option && current) {
      current.options.push(line);
    } else if (current?.options.length) {
      current.options[current.options.length - 1] += "\n" + line;
    } else if (current) {
      current.statement += "\n" + line;
    } else {
      passage.push(...shortBlocks(line));
    }
  }

  return {
    title: "Atividade",
    passage,
    instructions: [],
    questions: questions.map((question) => ({
      ...question,
      options: question.options.map((option, index) => {
        const match = OPTION_PATTERN.exec(option.split("\n")[0]);
        return match?.[1].toLowerCase() === String.fromCharCode(97 + index)
          ? option.slice(match[0].length - match[2].length)
          : option;
      }),
    })),
    teacherNotes:
      "O texto foi organizado em blocos e recebeu a formatação visual do perfil. A linguagem continua igual à do original.",
  };
}
