import { MAX_PDF_PAGES } from "@/core/domain/activity-limits";
import { detectDocumentType } from "@/core/domain/document-type";
import type { ExportFormat } from "@/core/ports/document-exporter.port";
import { ExtractDocumentTextUseCase } from "@/core/use-cases/extract-document-text";
import { getProfile } from "@/core/profiles";
import type { AdaptResult } from "./adapt-api";

export async function readDocumentInBrowser(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();

  const type = detectDocumentType(bytes);
  const readers = [];
  if (type === "pdf") {
    const { PdfReader } = await import("@/infrastructure/documents/readers/pdf-reader");
    readers.push(new PdfReader({ maxPages: MAX_PDF_PAGES }));
  } else if (type === "docx") {
    const { DocxReader } = await import("@/infrastructure/documents/readers/docx-reader");
    readers.push(new DocxReader());
  }
  const extracted = await new ExtractDocumentTextUseCase(readers).execute(bytes);
  signal.throwIfAborted();
  return extracted;
}

let pdfFontsRegistered = false;

export async function exportDocumentInBrowser(result: AdaptResult, format: ExportFormat) {
  const profile = getProfile(result.profile.id);
  if (format === "docx") {
    const [{ Packer }, { createActivityDocx }] = await Promise.all([
      import("docx"),
      import("@/infrastructure/documents/exporters/docx-exporter"),
    ]);
    return Packer.toBlob(
      createActivityDocx(result.activity, profile, result.formattedOnly),
    );
  }

  const [{ pdf }, { createActivityPdf, registerActivityPdfFonts, renderWithActivityFonts }] =
    await Promise.all([
      import("@react-pdf/renderer"),
      import("@/infrastructure/documents/exporters/activity-pdf"),
    ]);
  if (!pdfFontsRegistered) {
    registerActivityPdfFonts("/fonts");
    pdfFontsRegistered = true;
  }
  return renderWithActivityFonts(() =>
    pdf(createActivityPdf(result.activity, profile, result.formattedOnly)).toBlob(),
  );
}
