import type { AdaptedActivity } from "@/core/domain/activity";
import {
  findSourceQuestions,
  OPTION_PATTERN,
  QUESTION_PATTERN,
} from "@/core/domain/activity-patterns";
import { activitySchema } from "@/core/domain/activity-schema";
import { AiProviderError } from "@/core/domain/errors";
import {
  convertMarkdownBold,
  parseEmphasis,
  stripEmphasis,
} from "@/core/domain/rich-text";
import type { ActivityAdapter } from "@/core/ports/activity-adapter.port";
import { aiAdaptedActivitySchema } from "./adapted-activity.schema";
import { buildSystemInstruction, buildUserPrompt } from "./prompt-builder";
import type { JsonTextGenerator } from "./text-generator";

const sentences = new Intl.Segmenter("pt-BR", { granularity: "sentence" });
const words = new Intl.Segmenter("pt-BR", { granularity: "word" });
const MARKERS = /\[(?:imagem|gráfico|fórmula|numeração|nota|página \d+ sem texto)\]/g;

function limitEmphasis(text: string): string {
  const plain = stripEmphasis(text);
  const spans: { start: number; end: number; text: string; words: number }[] = [];
  let offset = 0;
  for (const segment of parseEmphasis(text)) {
    const end = offset + segment.text.length;
    if (segment.bold) {
      const count = Array.from(words.segment(segment.text)).filter(
        (word) => word.isWordLike,
      ).length;
      if (count > 0 && count <= 2)
        spans.push({ start: offset, end, text: segment.text, words: count });
    }
    offset = end;
  }

  let cursor = 0;
  let index = 0;
  const result: string[] = [];
  for (const sentence of sentences.segment(plain)) {
    let remaining = 2;
    const end = sentence.index + sentence.segment.length;
    while (index < spans.length && spans[index].start < end) {
      const span = spans[index++];
      if (span.start < sentence.index || span.end > end || span.words > remaining)
        continue;
      result.push(plain.slice(cursor, span.start), "[[", span.text, "]]");
      cursor = span.end;
      remaining -= span.words;
    }
  }
  result.push(plain.slice(cursor));
  return result.join("");
}

function cleanText(text: string, highlight = false): string {
  const cleaned = convertMarkdownBold(text)
    .replace(/^\s{0,3}(?:#{1,6}|>)\s+/gm, "")
    .replace(/\[([^\]\n]+)\]\((?:https?:\/\/|mailto:)[^\s)]+\)/g, "$1")
    .replace(/\*{2,}|\x60+/g, "")
    .trim();
  return highlight ? limitEmphasis(cleaned) : stripEmphasis(cleaned);
}

function parseAdaptation(
  json: string,
  input: Parameters<ActivityAdapter["adapt"]>[0],
): AdaptedActivity {
  if (json.length > 90_000) throw new AiProviderError();
  const data = aiAdaptedActivitySchema.parse(JSON.parse(json));
  const clean = (text: string) =>
    cleanText(text, input.profile.content.highlightKeywords);
  const activity = activitySchema.parse({
    title: cleanText(data.title),
    passage: data.passage.map(clean),
    instructions: data.instructions.map((text) =>
      clean(text.replace(QUESTION_PATTERN, "$2")),
    ),
    questions: data.questions.map((question) => ({
      number: question.number,
      statement: clean(question.statement.replace(QUESTION_PATTERN, "$2")),
      ...(question.options?.length
        ? {
            options: question.options.map((option) =>
              clean(option.replace(OPTION_PATTERN, "$2")),
            ),
          }
        : {}),
    })),
    teacherNotes:
      (data.teacherNotes && cleanText(data.teacherNotes)) ||
      "A linguagem e a organização foram ajustadas ao perfil escolhido. Compare o resultado com a atividade original.",
  });

  if (
    !activity.passage.length &&
    !activity.instructions.length &&
    !activity.questions.length
  ) {
    throw new AiProviderError();
  }

  const source = findSourceQuestions(input.sourceText);
  const outputNumbers = new Set(activity.questions.map(({ number }) => number));
  if (!source.length && outputNumbers.size !== activity.questions.length)
    throw new AiProviderError();
  if (
    source.length &&
    (source.length !== activity.questions.length ||
      source.some((question, index) => {
        const adapted = activity.questions[index];
        return (
          question.number !== adapted.number ||
          question.options.length !== (adapted.options?.length ?? 0)
        );
      }))
  )
    throw new AiProviderError();

  const originalMarkers = input.sourceText.match(MARKERS) ?? [];
  const adaptedText = [
    activity.title,
    ...activity.passage,
    ...activity.instructions,
    ...activity.questions.flatMap((question) => [
      question.statement,
      ...(question.options ?? []),
    ]),
  ].join("\n");
  const outputMarkers = adaptedText.match(MARKERS) ?? [];
  if (originalMarkers.join("\n") !== outputMarkers.join("\n"))
    throw new AiProviderError();
  return activity;
}

export class GeminiActivityAdapter implements ActivityAdapter {
  constructor(private readonly generator: JsonTextGenerator) {}

  async adapt(input: Parameters<ActivityAdapter["adapt"]>[0]): Promise<AdaptedActivity> {
    try {
      let activity: AdaptedActivity | undefined;
      const rawJson = await this.generator.generateJson({
        systemInstruction: buildSystemInstruction(input.profile),
        prompt: buildUserPrompt(input.sourceText),
        signal: input.signal,
        validateJson: (json) => {
          activity = parseAdaptation(json, input);
        },
      });
      return activity ?? parseAdaptation(rawJson, input);
    } catch (error) {
      throw new AiProviderError(error);
    }
  }
}
