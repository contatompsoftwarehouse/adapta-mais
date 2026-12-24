import { normalizeExtractedText } from "./text-normalizer";

export const QUESTION_PATTERN = /^(?:quest[ãa]o\s+)?(\d{1,4})\s*[).:\-–]\s+(.*)$/i;
const OPTION_PATTERN = /^(?:\(\s*)?([a-z]{1,2})\s*([).\-–])\s+(.*)$/i;

interface SourceQuestion {
  readonly number: number;
  statement: string;
  readonly options: { readonly label: string; text: string }[];
}

export function matchOption(line: string) {
  const match = OPTION_PATTERN.exec(line);
  if (!match || (match[1].length > 1 && match[2] !== ")")) return null;
  return { label: match[1], text: match[3] };
}

export function sourceActivityStructure(text: string) {
  const introduction: string[] = [];
  const questions: SourceQuestion[] = [];
  for (const raw of normalizeExtractedText(text).split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const question = QUESTION_PATTERN.exec(line);
    if (question) {
      questions.push({
        number: Number(question[1]),
        statement: question[2],
        options: [],
      });
      continue;
    }
    const current = questions.at(-1);
    if (!current) {
      introduction.push(line);
      continue;
    }
    const option = matchOption(line);
    const previous = current.options.at(-1);
    if (option) current.options.push(option);
    else if (previous) previous.text += "\n" + line;
    else current.statement += "\n" + line;
  }
  return { introduction, questions };
}
