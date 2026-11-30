const INVISIBLE_FORMATTING = /[\u00AD\u200B\uFEFF]/g;
const INVALID_TEXT_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function normalizeExtractedText(text: string): string {
  return text
    .toWellFormed()
    .replace(INVISIBLE_FORMATTING, "")
    .replace(INVALID_TEXT_CHARACTERS, "\uFFFD")
    .replace(/\r\n?/g, "\n")
    .trim();
}
