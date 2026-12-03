import { join } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import type { AdaptedActivity } from "@/core/domain/activity";
import type { LearningProfile } from "@/core/domain/learning-profile";
import type { DocumentExporter } from "@/core/ports/document-exporter.port";
import { createActivityPdf, registerActivityPdfFonts, renderWithActivityFonts } from "./activity-pdf";

registerActivityPdfFonts(join(process.cwd(), "public", "fonts"));

export class PdfExporter implements DocumentExporter {
  readonly format = "pdf" as const;

  async export(
    activity: AdaptedActivity,
    profile: LearningProfile,
    formattedOnly = false,
  ) {
    const buffer = await renderWithActivityFonts(() =>
      renderToBuffer(createActivityPdf(activity, profile, formattedOnly)),
    );
    return { buffer, mimeType: "application/pdf", fileName: "atividade-adapta-mais.pdf" };
  }
}
