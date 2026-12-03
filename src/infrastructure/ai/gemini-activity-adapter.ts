import type { AdaptedActivity } from "@/core/domain/activity";
import { matchOption, QUESTION_PATTERN, sourceActivityStructure } from "@/core/domain/activity-patterns";
import { customOptionLabels } from "@/core/domain/activity-outline";
import { activitySchema } from "@/core/domain/activity-schema";
import { activityValues } from "@/core/domain/activity-values";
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

function comparableOption(text: string) {
  return text.normalize("NFC").trim().replace(/\s+/gu, " ");
}

function parseAdaptation(
  json: string,
  input: Parameters<ActivityAdapter["adapt"]>[0],
): AdaptedActivity {
  if (json.length > 90_000) throw new AiProviderError();
  const data = aiAdaptedActivitySchema.parse(JSON.parse(json));
  const { questions: source } = sourceActivityStructure(input.sourceText);
  if (source.length && source.length !== data.questions.length) throw new AiProviderError();
  const clean = (text: string) =>
    cleanText(text, input.profile.content.highlightKeywords);
  const activity = activitySchema.parse({
    title: cleanText(data.title),
    passage: data.passage.map(clean),
    instructions: data.instructions.map((text) =>
      clean(text.replace(QUESTION_PATTERN, "$2")),
    ),
    questions: data.questions.map((question, index) => {
      const original = source[index];
      const candidates = question.options ?? [];
      if (original && (original.number !== question.number || original.options.length !== candidates.length))
        throw new AiProviderError();

      const options = candidates.map((candidate, optionIndex) => {
        const originalOption = original?.options[optionIndex];
        const text = candidate.trim();
        const prefixed = matchOption(text);
        if (!originalOption) return clean(prefixed?.text ?? text);
        const expected = comparableOption(originalOption.text);
        const matches = (value: string) =>
          comparableOption(value) === expected || comparableOption(stripEmphasis(convertMarkdownBold(value))) === expected;
        if (!matches(text) && !(prefixed && prefixed.label.toLowerCase() === originalOption.label.toLowerCase() && matches(prefixed.text)))
          throw new AiProviderError();
        return originalOption.text;
      });
      const labels = original && customOptionLabels(original.options.map(({ label }) => label));
      const statement = clean(question.statement.replace(QUESTION_PATTERN, "$2"));
      if (original && activityValues(original.statement).sort().join("|") !== activityValues(statement).sort().join("|"))
        throw new AiProviderError();
      return {
        number: question.number,
        statement,
        ...(options.length ? { options } : {}),
        ...(original && options.length ? { literalOptions: true } : {}),
        ...(labels ? { optionLabels: labels } : {}),
      };
    }),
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

  const outputNumbers = activity.questions.map(({ number }) => number);
  if (new Set(outputNumbers).size !== outputNumbers.length)
    throw new AiProviderError();
  if (
    activity.questions.some(
      ({ options, statement }) =>
        !statement.trim() ||
        options?.some((option) => !option.trim()),
    )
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
