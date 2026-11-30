import { z } from "zod";
import { activitySchema } from "@/core/domain/activity-schema";
import { ExportError, ValidationError } from "@/core/domain/errors";
import { getProfile, isLearningProfileId } from "@/core/profiles";
import { toErrorResponse } from "../error-response";
import { documentsInBrowserResponse, PRIVATE_HEADERS, readJson } from "../request-body";

export const runtime = "nodejs";
export const maxDuration = 30;

const exportRequest = z.object({
  activity: activitySchema,
  profileId: z.string().refine(isLearningProfileId),
  format: z.enum(["pdf", "docx"]),
  formattedOnly: z.boolean().optional(),
});

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser")
    return documentsInBrowserResponse();
  try {
    const result = exportRequest.safeParse(await readJson(request, 192 * 1024));
    if (!result.success)
      throw new ValidationError(
        "Envie uma atividade e um formato de exportação válidos.",
      );

    const { activity, profileId, format, formattedOnly } = result.data;
    try {
      const exporter =
        format === "pdf"
          ? new (
              await import("@/infrastructure/documents/exporters/pdf-exporter")
            ).PdfExporter()
          : new (
              await import("@/infrastructure/documents/exporters/docx-exporter")
            ).DocxExporter();
      const file = await exporter.export(activity, getProfile(profileId), formattedOnly);

      return new Response(Uint8Array.from(file.buffer), {
        headers: {
          ...PRIVATE_HEADERS,
          "Content-Type": file.mimeType,
          "Content-Disposition": `attachment; filename="${file.fileName}"`,
        },
      });
    } catch (error) {
      throw new ExportError(error);
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
