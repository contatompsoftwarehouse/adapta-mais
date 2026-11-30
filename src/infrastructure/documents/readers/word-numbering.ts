import { optionLetter } from "@/core/domain/activity-outline";
import { attribute, child, elements, wordName, wordRoot } from "./word-xml";

const ROMAN = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
] as const;

function roman(value: number): string {
  if (value < 1 || value > 3999) return String(value);
  let result = "";
  for (const [amount, symbol] of ROMAN) {
    const count = Math.floor(value / amount);
    result += symbol.repeat(count);
    value %= amount;
  }
  return result;
}

function formatNumber(value: number, format?: string): string {
  switch (format) {
    case "lowerLetter":
      return optionLetter(Math.max(0, value - 1));
    case "upperLetter":
      return optionLetter(Math.max(0, value - 1)).toUpperCase();
    case "lowerRoman":
      return roman(value).toLowerCase();
    case "upperRoman":
      return roman(value);
    case "decimalZero":
      return String(value).padStart(2, "0");
    default:
      return String(value);
  }
}

function indexed(root: Element, name: string, id: string): Map<string, Element> {
  return new Map(
    elements(root)
      .filter((node) => wordName(node) === name)
      .map((node) => [attribute(node, id) ?? "", node]),
  );
}

export class WordNumbering {
  private readonly definitions: Map<string, Element>;
  private readonly instances: Map<string, Element>;
  private readonly styles: Map<string, Element>;
  private readonly counters = new Map<string, Map<number, number>>();

  constructor(xml?: string, styles?: string) {
    const root = xml && wordRoot(xml, "numbering");
    this.definitions = root ? indexed(root, "abstractNum", "abstractNumId") : new Map();
    this.instances = root ? indexed(root, "num", "numId") : new Map();
    this.styles = styles
      ? indexed(wordRoot(styles, "styles"), "style", "styleId")
      : new Map();
  }

  private styleNumbering(properties?: Element): Element | undefined {
    let styleId = attribute(child(properties, "pStyle"));
    const visited = new Set<string>();
    while (styleId && !visited.has(styleId)) {
      visited.add(styleId);
      const style = this.styles.get(styleId);
      const numbering = child(child(style, "pPr"), "numPr");
      if (numbering) return numbering;
      styleId = attribute(child(style, "basedOn"));
    }
  }

  prefix(paragraph: Element, warnings: Set<string>): string {
    const properties = child(paragraph, "pPr");
    const direct = child(properties, "numPr");
    const styled = this.styleNumbering(properties);
    const id = attribute(child(direct, "numId")) ?? attribute(child(styled, "numId"));
    if (!id || id === "0") return "";
    const level = Number(
      attribute(child(direct, "ilvl")) ?? attribute(child(styled, "ilvl")) ?? 0,
    );
    const instance = this.instances.get(id);
    const abstract = this.definitions.get(
      attribute(child(instance, "abstractNumId")) ?? "",
    );
    const overrides = instance
      ? indexed(instance, "lvlOverride", "ilvl")
      : new Map<string, Element>();
    const levels = abstract
      ? indexed(abstract, "lvl", "ilvl")
      : new Map<string, Element>();
    const override = (index: number) => overrides.get(String(index));
    const definition = (index: number) =>
      child(override(index), "lvl") ?? levels.get(String(index));
    const start = (index: number) =>
      Number(
        attribute(child(override(index), "startOverride")) ??
          attribute(child(definition(index), "start")) ??
          1,
      );
    const current = definition(level);
    if (!current || !Number.isInteger(level) || level < 0 || level > 8) {
      warnings.add("Alguns itens do Word têm uma numeração que não pôde ser recuperada.");
      return "[numeração] ";
    }

    const values = this.counters.get(id) ?? new Map<number, number>();
    this.counters.set(id, values);
    for (const index of values.keys()) {
      if (index <= level) continue;
      const configured = Number(
        attribute(child(definition(index), "lvlRestart")) ?? index,
      );
      const restart =
        Number.isInteger(configured) && configured <= index ? configured : index;
      if (restart === level + 1) values.delete(index);
    }
    values.set(level, (values.get(level) ?? start(level) - 1) + 1);
    const format = attribute(child(current, "numFmt"));
    const label = attribute(child(current, "lvlText"));
    if (format === "bullet")
      return `${label && !/[\uE000-\uF8FF]/u.test(label) ? label : "•"} `;
    if (format === "none") return "";
    const pattern = label ?? `%${level + 1}.`;
    const legalStyle = child(current, "isLgl");
    const forceDecimal =
      legalStyle && !["0", "false", "off"].includes(attribute(legalStyle) ?? "");
    return (
      pattern.replace(/%([1-9])/g, (_, digit: string) => {
        const index = Number(digit) - 1;
        if (index > level) return "";
        return formatNumber(
          values.get(index) ?? start(index),
          forceDecimal ? "decimal" : attribute(child(definition(index), "numFmt")),
        );
      }) + " "
    );
  }
}
