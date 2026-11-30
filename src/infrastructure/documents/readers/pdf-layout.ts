import { OPTION_PATTERN, QUESTION_PATTERN } from "@/core/domain/activity-patterns";

export interface PdfFragment {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Row {
  readonly y: number;
  readonly fragments: PdfFragment[];
}

export interface PdfPage {
  readonly width: number;
  readonly height: number;
  readonly fragments: readonly PdfFragment[];
}

function rows(fragments: readonly PdfFragment[]): Row[] {
  const result: Row[] = [];
  const sorted = [...fragments].sort(
    (first, second) => first.y - second.y || first.x - second.x,
  );
  for (const fragment of sorted) {
    const last = result.at(-1);
    const tolerance = Math.max(2, Math.min(fragment.height * 0.3, 5));
    if (!last || Math.abs(last.y - fragment.y) > tolerance) {
      result.push({ y: fragment.y, fragments: [fragment] });
    } else {
      last.fragments.push(fragment);
    }
  }
  for (const row of result) row.fragments.sort((first, second) => first.x - second.x);
  return result;
}

function rowText(fragments: readonly PdfFragment[]): string {
  let text = "";
  let previous: PdfFragment | undefined;
  for (const fragment of fragments) {
    if (
      previous &&
      fragment.x - previous.x - previous.width > Math.max(1, previous.height * 0.13)
    ) {
      text += " ";
    }
    text += fragment.text;
    previous = fragment;
  }
  return text.trim();
}

function marginKey(row: Row, height: number): string | undefined {
  const side =
    row.y < height * 0.12 ? "top" : row.y > height * 0.88 ? "bottom" : undefined;
  if (!side) return undefined;
  const text = rowText(row.fragments);
  if (
    !text ||
    text.startsWith("[") ||
    OPTION_PATTERN.test(text) ||
    QUESTION_PATTERN.test(text)
  )
    return undefined;
  return (
    side +
    ":" +
    text.replace(/^(?:p[áa]g(?:ina)?\.?\s*)?\d+(?:\s*(?:\/|de)\s*\d+)?$/i, "#")
  );
}

function columnSplit(page: PdfPage, content: readonly Row[]): number | undefined {
  const candidates = [0.45, 0.475, 0.5, 0.525, 0.55].map((ratio) => ratio * page.width);
  let best: { x: number; score: number } | undefined;
  for (const x of candidates) {
    let left = 0;
    let right = 0;
    let paired = 0;
    let crossing = 0;
    const gutter = page.width * 0.012;
    for (const { fragments } of content) {
      if (
        fragments.some((part) => part.x < x - gutter && part.x + part.width > x + gutter)
      ) {
        crossing++;
        continue;
      }
      const hasLeft = fragments.some((part) => part.x + part.width <= x - gutter);
      const hasRight = fragments.some(
        (part) => part.x >= x + gutter && part.x < x + page.width * 0.17,
      );
      if (hasLeft) left++;
      if (hasRight) right++;
      if (hasLeft && hasRight) paired++;
    }
    const score = left + right + paired - crossing * 2;
    if (
      left >= 2 &&
      right >= 2 &&
      (paired >= 1 || (left >= 3 && right >= 3)) &&
      crossing <= Math.max(2, right / 3) &&
      (!best || score > best.score)
    ) {
      best = { x, score };
    }
  }
  return best?.x;
}

function paragraphs(content: readonly Row[]): string {
  const blocks: string[] = [];
  let previousRow: Row | undefined;
  for (const row of content) {
    const line = rowText(row.fragments);
    if (!line) continue;
    const previous = blocks.at(-1);
    const fontSize = row.fragments[0]?.height ?? 10;
    const lineGap = previousRow ? row.y - previousRow.y : Infinity;
    const indentation = previousRow
      ? row.fragments[0].x - previousRow.fragments[0].x
      : Infinity;
    const isClose = lineGap <= fontSize * 1.65 && indentation < fontSize * 0.75;
    const isStructural =
      QUESTION_PATTERN.test(line) ||
      OPTION_PATTERN.test(line) ||
      /^(?:[-•*–]\s|\[)/.test(line);
    if (
      previous &&
      isClose &&
      !isStructural &&
      /\p{L}[-\u00AD]$/u.test(previous) &&
      /^\p{Ll}/u.test(line)
    ) {
      blocks[blocks.length - 1] = previous.slice(0, -1) + line;
    } else if (
      previous &&
      isClose &&
      !isStructural &&
      !/[.!?:;…\]]$/.test(previous) &&
      /^\p{Ll}/u.test(line)
    ) {
      blocks[blocks.length - 1] = previous + " " + line;
    } else {
      blocks.push(line);
    }
    previousRow = row;
  }
  return blocks.join("\n\n");
}

function splitColumns(content: readonly Row[], x: number): string {
  const result: string[] = [];
  let left: Row[] = [];
  let right: Row[] = [];
  function flush() {
    result.push(paragraphs(left), paragraphs(right));
    left = [];
    right = [];
  }
  for (const row of content) {
    if (row.fragments.some((part) => part.x < x && part.x + part.width > x)) {
      flush();
      result.push(paragraphs([row]));
      continue;
    }
    const leftParts = row.fragments.filter((part) => part.x < x);
    const rightParts = row.fragments.filter((part) => part.x >= x);
    if (leftParts.length) left.push({ y: row.y, fragments: leftParts });
    if (rightParts.length) right.push({ y: row.y, fragments: rightParts });
  }
  flush();
  return result.filter(Boolean).join("\n\n");
}

export function reconstructPdf(pages: readonly PdfPage[], warnings: Set<string>): string {
  const pageRows = pages.map((page) => rows(page.fragments));
  const counts = new Map<string, number>();
  pageRows.forEach((content, index) => {
    const keys = new Set(content.map((row) => marginKey(row, pages[index].height)));
    for (const key of keys) if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return pageRows
    .map((content, index) => {
      const page = pages[index];
      const body = content.filter((row) => {
        const key = marginKey(row, page.height);
        if (!key || (counts.get(key) ?? 0) < Math.max(2, Math.ceil(pages.length * 0.6)))
          return true;
        warnings.add(
          "Cabeçalhos, rodapés ou números de página repetidos foram removidos. Confira as margens do original.",
        );
        return false;
      });
      const split = columnSplit(page, body);
      if (split === undefined) return paragraphs(body);
      warnings.add(
        `Página ${index + 1}: duas colunas detectadas. Confira a leitura da esquerda para a direita.`,
      );
      return splitColumns(body, split);
    })
    .filter(Boolean)
    .join("\n\n");
}
