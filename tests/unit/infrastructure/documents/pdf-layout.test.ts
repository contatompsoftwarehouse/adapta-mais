import { describe, expect, it } from "vitest";
import {
  reconstructPdf,
  type PdfFragment,
} from "@/infrastructure/documents/readers/pdf-layout";

function fragment(text: string, x: number, y: number, width = 150): PdfFragment {
  return { text, x, y, height: 12, width };
}

describe("reconstructPdf", () => {
  it("lê a coluna esquerda antes da direita e reúne palavras hifenizadas", () => {
    const warnings = new Set<string>();
    const text = reconstructPdf(
      [
        {
          width: 600,
          height: 800,
          fragments: [
            fragment("1) A água é impor-", 45, 90),
            fragment("3) Onde a água circula?", 323, 90),
            fragment("tante para todos.", 45, 104),
            fragment("a) Nos rios.", 323, 104),
            fragment("2) Onde chove?", 45, 144),
            fragment("4) O que é uma nuvem?", 323, 144),
          ],
        },
      ],
      warnings,
    );
    expect(text).toBe(
      "1) A água é importante para todos.\n\n2) Onde chove?\n\n3) Onde a água circula?\n\na) Nos rios.\n\n4) O que é uma nuvem?",
    );
    expect([...warnings]).toEqual([expect.stringContaining("duas colunas")]);
  });

  it("remove margens repetidas e preserva o conteúdo entre elas", () => {
    const warnings = new Set<string>();
    const text = reconstructPdf(
      [1, 2].map((number) => ({
        width: 600,
        height: 800,
        fragments: [
          fragment("Escola", 45, 20),
          fragment(`${number}) Descreva o resultado.`, 45, 150),
          fragment(`Página ${number}`, 250, 785),
        ],
      })),
      warnings,
    );
    expect(text).toBe("1) Descreva o resultado.\n\n2) Descreva o resultado.");
    expect([...warnings]).toEqual([expect.stringContaining("margens")]);
  });
});
