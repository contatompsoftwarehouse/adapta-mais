import { FileReadError } from "@/core/domain/errors";
import type { DocumentReader } from "@/core/ports/document-reader.port";
import { readDocxParts } from "./docx-archive";
import { WordNumbering } from "./word-numbering";
import { attribute, child, elements, wordName, wordRoot } from "./word-xml";

const SCRIPT_CHARACTERS = {
  superscript: "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾",
  subscript: "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎",
};
const BASE_CHARACTERS = "0123456789+-=()";

function script(text: string, alignment?: string): string {
  if (alignment !== "superscript" && alignment !== "subscript") return text;
  const characters = SCRIPT_CHARACTERS[alignment];
  return Array.from(text)
    .map((character) => {
      const index = BASE_CHARACTERS.indexOf(character);
      return index < 0
        ? alignment === "superscript"
          ? `^(${character})`
          : `_(${character})`
        : characters[index];
    })
    .join("");
}

function inline(
  node: Element,
  warnings: Set<string>,
  depth = 0,
  vertical?: string,
): string {
  if (depth > 64) throw new FileReadError();
  const name = wordName(node);
  if (node.localName === "oMath" || node.localName === "oMathPara") {
    warnings.add("Fórmulas do Word foram sinalizadas no texto.");
    return "[fórmula]";
  }
  if (name === "drawing" || name === "pict" || name === "object") {
    const marker = node.getElementsByTagNameNS("*", "chart").length
      ? "[gráfico]"
      : "[imagem]";
    warnings.add("Imagens, gráficos ou objetos do Word foram sinalizados no texto.");
    return marker;
  }
  switch (name) {
    case "t":
      return script(node.textContent ?? "", vertical);
    case "tab":
      return "\t";
    case "br":
    case "cr":
      return "\n";
    case "noBreakHyphen":
      return "‑";
    case "footnoteReference":
    case "endnoteReference":
      warnings.add("Notas do Word foram sinalizadas na posição das referências.");
      return "[nota]";
    case "r":
      vertical = attribute(child(child(node, "rPr"), "vertAlign"));
      break;
    case "del":
    case "pPr":
    case "rPr":
      return "";
  }
  const children =
    node.localName === "AlternateContent"
      ? elements(elements(node).find((element) => element.localName === "Choice") ?? node)
      : elements(node);
  return children
    .map((element) => inline(element, warnings, depth + 1, vertical))
    .join("");
}

function blocks(
  node: Element,
  numbering: WordNumbering,
  warnings: Set<string>,
  depth = 0,
): string[] {
  if (depth > 64) throw new FileReadError();
  return elements(node).flatMap((element) => {
    switch (wordName(element)) {
      case "p":
        return [numbering.prefix(element, warnings) + inline(element, warnings)];
      case "tbl": {
        warnings.add(
          "As tabelas do Word foram convertidas em linhas, com as células separadas por barras verticais.",
        );
        return elements(element)
          .filter((row) => wordName(row) === "tr")
          .map((row) =>
            elements(row)
              .filter((cell) => wordName(cell) === "tc")
              .map((cell) =>
                blocks(cell, numbering, warnings, depth + 1)
                  .join(" / ")
                  .replaceAll("\n", " / "),
              )
              .join(" | "),
          );
      }
      case "sectPr":
        if (child(element, "headerReference") || child(element, "footerReference")) {
          warnings.add("Cabeçalhos e rodapés do Word ficaram fora do texto importado.");
        }
        return [];
      case "tcPr":
      case "del":
        return [];
      default:
        if (element.localName === "oMathPara") return [inline(element, warnings)];
        return blocks(element, numbering, warnings, depth + 1);
    }
  });
}

export class DocxReader implements DocumentReader {
  readonly type = "docx" as const;

  async read(bytes: Uint8Array) {
    const parts = await readDocxParts(bytes);
    const body = child(
      wordRoot(parts.get("word/document.xml") ?? "", "document"),
      "body",
    );
    if (!body) throw new FileReadError();
    const warnings = new Set<string>();
    const numbering = new WordNumbering(
      parts.get("word/numbering.xml"),
      parts.get("word/styles.xml"),
    );
    return {
      text: blocks(body, numbering, warnings).join("\n\n"),
      warnings: [...warnings],
    };
  }
}
