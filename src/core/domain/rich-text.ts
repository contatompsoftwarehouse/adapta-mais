export interface TextSegment {
  readonly text: string;
  readonly bold: boolean;
}

export interface ActivityTextOptions {
  readonly formattedOnly?: boolean;
  readonly literal?: boolean;
  readonly highlightWords?: readonly string[];
}

export function activityTextSegments(text: string, options: ActivityTextOptions = {}): TextSegment[] {
  if (options.literal) return [{ text, bold: false }];
  if (options.highlightWords?.length) return passageEmphasis(text, options.highlightWords);
  return options.formattedOnly ? [{ text, bold: false }] : parseEmphasis(text);
}

const EMPHASIS_PATTERN = /\[\[(.+?)\]\]/g;
const MARKDOWN_BOLD_PATTERN = /\*\*(.+?)\*\*/g;

export function parseEmphasis(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(EMPHASIS_PATTERN)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ text: input.slice(lastIndex, start), bold: false });
    }
    segments.push({ text: match[1] ?? "", bold: true });
    lastIndex = start + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex), bold: false });
  }
  return segments;
}

export function stripEmphasis(input: string): string {
  return input.replace(EMPHASIS_PATTERN, "$1");
}

export function convertMarkdownBold(input: string): string {
  return input.replace(MARKDOWN_BOLD_PATTERN, "[[$1]]");
}

const sentences = new Intl.Segmenter("pt-BR", { granularity: "sentence" });
const words = new Intl.Segmenter("pt-BR", { granularity: "word" });

export function splitSentences(text: string): string[] {
  return Array.from(sentences.segment(text), ({ segment }) => segment.trim()).filter(Boolean);
}

export function extractHighlightWords(text: string) {
  return Array.from(words.segment(text.normalize("NFC").toLocaleLowerCase("pt-BR")))
    .filter(({ isWordLike }) => isWordLike)
    .map(({ segment }) => segment);
}

export function passageEmphasis(text: string, selected: readonly string[]): TextSegment[] {
  const highlights = new Set(selected);
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const sentence of sentences.segment(text)) {
    let remaining = 2;
    for (const word of words.segment(sentence.segment)) {
      if (!remaining) break;
      if (!word.isWordLike || !highlights.has(word.segment.normalize("NFC").toLocaleLowerCase("pt-BR"))) continue;
      const start = sentence.index + word.index;
      if (cursor < start) segments.push({ text: text.slice(cursor, start), bold: false });
      segments.push({ text: word.segment, bold: true });
      cursor = start + word.segment.length;
      remaining--;
    }
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), bold: false });
  return segments;
}
