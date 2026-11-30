import { getDocumentProxy, getResolvedPDFJS } from "unpdf";
import { DocumentWithoutTextError, ValidationError } from "@/core/domain/errors";
import type { DocumentReader } from "@/core/ports/document-reader.port";
import { reconstructPdf, type PdfFragment, type PdfPage } from "./pdf-layout";

type PdfProxy = Awaited<ReturnType<typeof getDocumentProxy>>;
type PdfPageProxy = Awaited<ReturnType<PdfProxy["getPage"]>>;

async function imageMarkers(page: PdfPageProxy): Promise<PdfFragment[]> {
  const { OPS, Util } = await getResolvedPDFJS();
  const { fnArray, argsArray } = await page.getOperatorList();
  const viewport = page.getViewport({ scale: 1 });
  const stack: number[][] = [];
  let transform = [1, 0, 0, 1, 0, 0];
  const positions: PdfFragment[] = [];
  const imageOperations = new Set([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintInlineImageXObjectGroup,
    OPS.paintImageMaskXObject,
    OPS.paintImageMaskXObjectGroup,
    OPS.paintImageXObjectRepeat,
    OPS.paintImageMaskXObjectRepeat,
  ]);
  fnArray.forEach((operation, index) => {
    if (operation === OPS.save || operation === OPS.paintFormXObjectBegin)
      stack.push(transform);
    if (operation === OPS.restore || operation === OPS.paintFormXObjectEnd)
      transform = stack.pop() ?? transform;
    if (operation === OPS.transform || operation === OPS.paintFormXObjectBegin) {
      const args = operation === OPS.transform ? argsArray[index] : argsArray[index]?.[0];
      if (Array.isArray(args) && args.length === 6)
        transform = Util.transform(transform, args);
    }
    if (!imageOperations.has(operation)) return;
    const first = viewport.convertToViewportPoint(transform[4], transform[5]);
    const second = viewport.convertToViewportPoint(
      transform[0] + transform[2] + transform[4],
      transform[1] + transform[3] + transform[5],
    );
    if (Math.hypot(first[0] - second[0], first[1] - second[1]) < 12) return;
    positions.push({
      text: "[imagem]",
      x: Math.min(first[0], second[0]),
      y: (first[1] + second[1]) / 2,
      width: 48,
      height: 10,
    });
  });
  return positions;
}

export class PdfReader implements DocumentReader {
  readonly type = "pdf" as const;

  constructor(private readonly options: { readonly maxPages: number }) {}

  async read(bytes: Uint8Array) {
    const { PasswordException } = await getResolvedPDFJS();
    const pdf = await getDocumentProxy(bytes, {
      disableFontFace: true,
      maxImageSize: 2_000_000,
      isOffscreenCanvasSupported: false,
      isImageDecoderSupported: false,
      verbosity: 0,
    }).catch((error: unknown) => {
      if (error instanceof PasswordException) {
        throw new ValidationError(
          "O PDF está protegido por senha. Envie uma cópia desbloqueada.",
        );
      }
      throw error;
    });
    try {
      if (pdf.numPages > this.options.maxPages) {
        throw new ValidationError(
          `O PDF tem ${pdf.numPages} páginas. Envie um trecho de até ${this.options.maxPages} páginas.`,
        );
      }
      const warnings = new Set<string>([
        "Confira o PDF original. Tabelas, gráficos vetoriais e fórmulas podem perder a disposição ou não aparecer no texto.",
      ]);
      const pages: PdfPage[] = [];
      let totalText = 0;
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const viewport = page.getViewport({ scale: 1 });
        const fragments: PdfFragment[] = [];
        const seen = new Set<string>();
        const { items } = await page.getTextContent();
        for (const item of items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const [x, y] = viewport.convertToViewportPoint(
            item.transform[4],
            item.transform[5],
          );
          const fragment = {
            text: item.str,
            x,
            y,
            width: item.width,
            height: item.height || 10,
          };
          if (
            page.rotate === 0 &&
            Math.abs(item.transform[1]) > Math.abs(item.transform[0]) * 0.4
          ) {
            warnings.add(
              "Texto inclinado foi sinalizado como possível marca-d’água. Confira se havia conteúdo útil nessa posição.",
            );
            continue;
          }
          const key = `${Math.round(x)}:${Math.round(y)}:${item.str.trim()}`;
          if (seen.has(key)) {
            warnings.add("Texto sobreposto ou duplicado foi removido.");
            continue;
          }
          seen.add(key);
          totalText += item.str.length;
          if (totalText > 60_000)
            throw new ValidationError(
              "O PDF tem texto demais. Envie apenas o trecho da atividade.",
            );
          fragments.push(fragment);
        }
        if (!fragments.length) {
          warnings.add(`Página ${index} sem texto selecionável.`);
          fragments.push({
            text: `[página ${index} sem texto]`,
            x: 0,
            y: 0,
            width: 100,
            height: 10,
          });
        } else {
          try {
            const markers = await imageMarkers(page);
            if (markers.length)
              warnings.add("As imagens detectadas no PDF foram sinalizadas no texto.");
            fragments.push(...markers);
          } catch {
            warnings.add(`Não foi possível verificar as imagens da página ${index}.`);
          }
        }
        pages.push({ fragments, width: viewport.width, height: viewport.height });
        page.cleanup();
      }
      if (!totalText) throw new DocumentWithoutTextError();
      return { text: reconstructPdf(pages, warnings), warnings: [...warnings] };
    } finally {
      await pdf.loadingTask.destroy();
    }
  }
}
