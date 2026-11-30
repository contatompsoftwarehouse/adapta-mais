export const QUESTION_PATTERN = /^(?:quest[ãa]o\s+)?(\d{1,4})\s*[).:\-–]\s+(.*)$/i;
export const OPTION_PATTERN = /^(?:\(\s*)?([a-z])\s*[).\-–]\s+(.*)$/i;

interface SourceQuestion {
  readonly number: number;
  readonly options: string[];
}

export function findSourceQuestions(text: string): SourceQuestion[] {
  const questions: SourceQuestion[] = [];
  for (const line of text.split("\n")) {
    const question = QUESTION_PATTERN.exec(line.trim());
    if (question) {
      questions.push({ number: Number(question[1]), options: [] });
      continue;
    }
    const option = OPTION_PATTERN.exec(line.trim());
    if (option) questions.at(-1)?.options.push(option[1].toLowerCase());
  }
  return questions;
}
