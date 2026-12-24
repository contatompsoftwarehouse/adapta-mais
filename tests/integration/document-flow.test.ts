import {
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from "docx";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Document as Pdf, Page, Text, renderToBuffer } from "@react-pdf/renderer";
import { extractText } from "unpdf";
import { POST as adapt } from "@/app/api/adapt/route";
import { POST as exportFile } from "@/app/api/export/route";
import { POST as extract } from "@/app/api/extract/route";
import { MAX_UPLOAD_BYTES } from "@/core/domain/activity-limits";
import { activityToPlainText } from "@/core/domain/activity-text";
import { LEARNING_PROFILE_IDS } from "@/core/domain/learning-profile";
import { formatActivity } from "@/core/domain/format-activity";
import { DOCX_MIME_TYPE } from "@/core/domain/document-type";
import { readDocxParts } from "@/infrastructure/documents/readers/docx-archive";
import { DocxReader } from "@/infrastructure/documents/readers/docx-reader";

const url = "http://localhost";
const original =
  "Leia sobre a água. Observe o mapa. Escreva uma frase.\n\n1) Qual é o tema?\na) Água\nb) Terra";
const activity = formatActivity(original);

function jsonRequest(path: string, data: unknown) {
  return new Request(url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

function fileRequest(
  bytes: ArrayBuffer,
  name: string,
  type = "application/octet-stream",
) {
  const form = new FormData();
  form.set("file", new File([bytes], name, { type }));
  return new Request(url + "/api/extract", { method: "POST", body: form });
}

async function pdfBytes(pageCount: number, text?: string, userPassword?: string) {
  const pages = Array.from({ length: pageCount }, (_, index) =>
    createElement(
      Page,
      { key: index, size: "A4" },
      text && createElement(Text, null, text),
    ),
  );
  return Uint8Array.from(
    await renderToBuffer(createElement(Pdf, { userPassword }, ...pages)),
  ).buffer;
}

describe("fluxos de atividade", () => {
  it.each(LEARNING_PROFILE_IDS)("preserva a mesma folha em PDF e Word para o perfil %s", async (profileId) => {
    const reviewed = {
      title: "Números e [[símbolos]]",
      passage: ["Funções f: ℝ → ℝ e conjuntos A ⊆ B."],
      instructions: ["[[Calcule]] 3 × 4.\nConfira se 12 ≥ 10.", "Compare √9 e π."],
      questions: [
        { number: 9_999, statement: "Qual é o [[resultado]]?", options: ["x² − 1", "[[-1]]\nou +1"], optionLabels: ["A", "WW"], literalOptions: true },
        { number: 0, statement: "Explique por que 7 ∉ A." },
      ],
      teacherNotes: "Lembrete para o professor",
    };
    const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
    const expected = normalize(activityToPlainText(reviewed));
    for (const format of ["pdf", "docx"] as const) {
      const response = await exportFile(jsonRequest("/api/export", { activity: reviewed, profileId, format }));
      expect(response.status).toBe(200);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const { text } = format === "pdf"
        ? await extractText(bytes, { mergePages: true })
        : await new DocxReader().read(bytes);
      expect(normalize(text)).toBe(expected);
    }
  });

  it("exporta o conteúdo e os destaques sem cabeçalho ou rodapé do aplicativo", async () => {
    const reviewed = { ...activity, manualRevision: true, highlightWords: ["água"] };
    const request = { activity: reviewed, profileId: "dyslexia", formattedOnly: true };
    const pdf = await exportFile(jsonRequest("/api/export", { ...request, format: "pdf" }));
    expect(pdf.status).toBe(200);
    const { text } = await extractText(new Uint8Array(await pdf.arrayBuffer()), { mergePages: true });
    expect(text).toContain(reviewed.title);
    expect(text).not.toMatch(/Adapta\+|Revisada sem IA|Revise esta sugestão|Página \d+/i);

    const word = await exportFile(jsonRequest("/api/export", { ...request, format: "docx" }));
    expect(word.status).toBe(200);
    const parts = await readDocxParts(new Uint8Array(await word.arrayBuffer()));
    const document = parts.get("word/document.xml");
    expect(document).not.toMatch(/<w:(?:headerReference|footerReference)\b/);
    expect(document).toContain('<w:pgMar w:top="800"');
    expect(document).toContain("<w:pBdr>");
    expect(document).toContain('<w:outlineLvl w:val="0"');
    expect(parts.get("word/styles.xml")).toContain('<w:lang w:val="pt-BR"');
    const runs = document?.match(/<w:r>[\s\S]*?<\/w:r>/gu) ?? [];
    expect(runs.find((run) => run.includes(">água</w:t>"))).toMatch(/<w:b[ />]/u);
    expect(document).not.toContain("[[água]]");
  });

  it("aplica os limites de páginas e distingue PDF protegido de PDF sem texto", async () => {
    const noText = await extract(fileRequest(await pdfBytes(1), "escaneado.pdf"));
    expect(noText.status).toBe(422);
    expect((await noText.json()).error.code).toBe("DOCUMENT_WITHOUT_TEXT");

    const protectedPdf = await extract(
      fileRequest(await pdfBytes(1, "Texto", "senha de teste"), "protegido.pdf"),
    );
    expect(protectedPdf.status).toBe(400);
    expect((await protectedPdf.json()).error.message).toContain("protegido por senha");

    const longPdf = await extract(fileRequest(await pdfBytes(31, "Texto"), "longo.pdf"));
    expect(longPdf.status).toBe(400);
    expect((await longPdf.json()).error.message).toContain("30 páginas");
  }, 30_000);
  it("rejeita adaptação por IA sem confirmação de privacidade", async () => {
    const response = await adapt(
      jsonRequest("/api/adapt", { text: original, profileId: "dyslexia" }),
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("exporta todas as linhas de uma questão longa e rotula a 27ª alternativa", async () => {
    const lines = Array.from({ length: 70 }, (_, index) => `Linha da questão ${index + 1}.`);
    const longActivity = {
      ...activity,
      questions: [{
        number: 1,
        statement: lines.join("\n"),
        options: Array.from({ length: 27 }, (_, index) => `Alternativa ${index + 1}`),
      }],
    };
    for (const format of ["pdf", "docx"] as const) {
      const exported = await exportFile(jsonRequest("/api/export", {
        activity: longActivity,
        profileId: "dyslexia",
        format,
        formattedOnly: true,
      }));
      expect(exported.status).toBe(200);
      const bytes = new Uint8Array(await exported.arrayBuffer());
      const document = format === "pdf"
        ? await extractText(bytes, { mergePages: true })
        : await new DocxReader().read(bytes);
      if ("totalPages" in document) expect(document.totalPages).toBeGreaterThan(1);
      const { text } = document;
      for (const line of lines) expect(text).toContain(line);
      expect(text).toMatch(/aa\)\s*Alternativa 27/);
    }
  });

  it.each([
    ["pdf", "application/pdf"],
    ["docx", DOCX_MIME_TYPE],
  ])(
    "gera %s e importa pelo conteúdo",
    async (format, mimeType) => {
      const exported = await exportFile(
        jsonRequest("/api/export", {
          activity,
          profileId: "dyslexia",
          format,
          formattedOnly: true,
        }),
      );
      expect(exported.status).toBe(200);
      expect(exported.headers.get("Content-Type")).toBe(mimeType);
      expect(exported.headers.get("Cache-Control")).toBe("no-store");
      const imported = await extract(
        fileRequest(await exported.arrayBuffer(), "sem-extensao"),
      );
      expect(imported.status).toBe(200);
      const result = await imported.json();
      expect(result.origin).toBe(format);
      expect(result.text).toContain("Qual é o tema?");
      expect(result.text).toMatch(/a\)\s*Água/);
      expect(result.text).toMatch(/b\)\s*Terra/);
    },
    30_000,
  );

  it("preserva listas que reiniciam, tabelas e elementos em super/subscrito do Word", async () => {
    const numbered = (reference: string, text: string) =>
      new Paragraph({
        text,
        numbering: { reference, level: 0 },
      });
    const document = new Document({
      numbering: {
        config: [
          {
            reference: "roman",
            levels: [
              { level: 0, format: LevelFormat.UPPER_ROMAN, text: "%1.", start: 2 },
            ],
          },
          {
            reference: "letters",
            levels: [{ level: 0, format: LevelFormat.LOWER_LETTER, text: "%1)" }],
          },
          {
            reference: "restart",
            levels: [{ level: 0, format: LevelFormat.LOWER_LETTER, text: "%1)" }],
          },
        ],
      },
      sections: [
        {
          children: [
            numbered("roman", "Leitura"),
            numbered("letters", "Primeira"),
            numbered("letters", "Segunda"),
            numbered("restart", "Reiniciada"),
            new Paragraph({
              children: [
                new TextRun("H"),
                new TextRun({ text: "2", subScript: true }),
                new TextRun("O e m"),
                new TextRun({ text: "2", superScript: true }),
              ],
            }),
            new Table({
              rows: [
                new TableRow({
                  children: ["Nome", "Forma"].map(
                    (text) => new TableCell({ children: [new Paragraph(text)] }),
                  ),
                }),
              ],
            }),
          ],
        },
      ],
    });
    const response = await extract(
      fileRequest(
        Uint8Array.from(await Packer.toBuffer(document)).buffer,
        "atividade.zip",
      ),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.text).toContain("II. Leitura");
    expect(result.text).toContain("a) Primeira");
    expect(result.text).toContain("b) Segunda");
    expect(result.text).toContain("a) Reiniciada");
    expect(result.text).toContain("H₂O e m²");
    expect(result.text).toContain("Nome | Forma");
  });

  it("rejeita arquivos que só têm extensão conhecida, arquivos vazios e acima do limite", async () => {
    const fake = new TextEncoder().encode("arquivo de texto");
    expect(
      (await extract(fileRequest(fake.buffer, "arquivo.pdf", "application/pdf"))).status,
    ).toBe(415);
    expect((await extract(fileRequest(new ArrayBuffer(0), "vazio.docx"))).status).toBe(
      400,
    );
    expect(
      (await extract(fileRequest(new ArrayBuffer(MAX_UPLOAD_BYTES + 1), "grande.pdf")))
        .status,
    ).toBe(413);
  });
});
