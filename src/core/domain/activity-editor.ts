import type { AdaptedActivity, AdaptedQuestion } from "./activity";
import { activitySchema } from "./activity-schema";

export interface ActivityDraft {
  title: string;
  passage: string[];
  instructions: string[];
  questions: Array<{
    number: number;
    statement: string;
    options: string[];
    optionLabels?: string[];
    literalOptions?: boolean;
  }>;
  teacherNotes: string;
  highlightWords?: string[];
}

export interface ActivityDraftValidation {
  readonly success: true;
  readonly activity: AdaptedActivity;
}

export interface ActivityDraftValidationError {
  readonly success: false;
  readonly message: string;
  readonly field: readonly PropertyKey[];
}

export type ActivityDraftResult = ActivityDraftValidation | ActivityDraftValidationError;

export function createActivityDraft(activity: AdaptedActivity): ActivityDraft {
  return {
    title: activity.title,
    passage: [...activity.passage],
    instructions: [...activity.instructions],
    questions: activity.questions.map((question) => ({
      number: question.number,
      statement: question.statement,
      options: [...(question.options ?? [])],
      ...(question.optionLabels ? { optionLabels: [...question.optionLabels] } : {}),
      ...(question.literalOptions ? { literalOptions: true } : {}),
    })),
    teacherNotes: activity.teacherNotes ?? "",
    ...(activity.highlightWords?.length
      ? { highlightWords: [...activity.highlightWords] }
      : {}),
  };
}

function cleanLine(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

function invalid(message: string, ...field: PropertyKey[]): ActivityDraftValidationError {
  return { success: false, message, field };
}

export function validateActivityDraft(
  draft: ActivityDraft,
  original?: AdaptedActivity,
): ActivityDraftResult {
  const title = cleanLine(draft.title);
  if (!title) return invalid("Informe um título para a atividade.", "title");

  const passage = draft.passage.map(cleanLine);
  const instructions = draft.instructions.map(cleanLine);

  const emptyParagraph = passage.indexOf("");
  if (emptyParagraph !== -1)
    return invalid("Preencha ou remova o parágrafo vazio.", "passage", emptyParagraph);
  const emptyStep = instructions.indexOf("");
  if (emptyStep !== -1)
    return invalid("Preencha ou remova o passo vazio.", "instructions", emptyStep);

  const originalCounts = new Map<number, number>();
  for (const { number } of original?.questions ?? []) {
    originalCounts.set(number, (originalCounts.get(number) ?? 0) + 1);
  }
  const editedCounts = new Map<number, number>();

  const questions: AdaptedQuestion[] = [];
  for (const [index, question] of draft.questions.entries()) {
    const number = Number(question.number);
    const minimumNumber = originalCounts.has(0) ? 0 : 1;
    if (!Number.isInteger(number) || number < minimumNumber || number > 9_999)
      return invalid(
        `Use um número inteiro entre ${minimumNumber} e 9.999.`,
        "questions",
        index,
        "number",
      );
    const count = (editedCounts.get(number) ?? 0) + 1;
    if (count > (originalCounts.get(number) ?? 1))
      return invalid("Não repita o número de uma questão.", "questions", index, "number");
    editedCounts.set(number, count);

    const statement = cleanLine(question.statement);
    if (!statement)
      return invalid("Informe o enunciado da questão.", "questions", index, "statement");

    const options = question.options.map(cleanLine);
    const emptyOption = options.indexOf("");
    if (emptyOption !== -1)
      return invalid(
        "Preencha ou remova a alternativa vazia.",
        "questions",
        index,
        "options",
        emptyOption,
      );

    questions.push({
      number,
      statement,
      ...(options.length ? { options } : {}),
      ...(options.length && question.optionLabels
        ? { optionLabels: question.optionLabels }
        : {}),
      ...(options.length && question.literalOptions ? { literalOptions: true } : {}),
    });
  }

  const result = activitySchema.safeParse({
    title,
    passage,
    instructions,
    questions,
    teacherNotes: cleanLine(draft.teacherNotes) || undefined,
    ...(draft.highlightWords?.length ? { highlightWords: draft.highlightWords } : {}),
    ...(original?.manualRevision ? { manualRevision: true } : {}),
  });
  return result.success
    ? { success: true, activity: result.data }
    : invalid(
        "Revise os campos. Há um valor inválido ou longo demais.",
        ...result.error.issues[0].path,
      );
}
