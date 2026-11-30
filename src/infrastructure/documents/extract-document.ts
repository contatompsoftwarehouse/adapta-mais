import { MAX_PDF_PAGES } from "@/core/domain/activity-limits";
import { ExtractDocumentTextUseCase } from "@/core/use-cases/extract-document-text";
import { DocxReader } from "./readers/docx-reader";
import { PdfReader } from "./readers/pdf-reader";

export const extractDocumentText = new ExtractDocumentTextUseCase([
  new PdfReader({ maxPages: MAX_PDF_PAGES }),
  new DocxReader(),
]);
