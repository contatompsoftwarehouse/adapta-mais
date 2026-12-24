import { z } from "zod";
import { AppError } from "@/core/domain/errors";
import type { ExtractedDocument } from "@/core/use-cases/extract-document-text";
import type { AdaptResult } from "./adapt-api";
import { extractApiErrorMessage } from "./api-error-message";
import { DOCUMENT_TYPES, DOCX_MIME_TYPE } from "@/core/domain/document-type";
import type { ExportFormat } from "@/core/ports/document-exporter.port";

const extractedSchema = z.object({
  text: z.string().min(1),
  origin: z.enum(DOCUMENT_TYPES),
  warnings: z.array(z.string()),
});

export type ImportedActivity = ExtractedDocument;

async function requestDocument(path: string, options: RequestInit, fallback: string) {
  let response: Response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    if (options.signal?.aborted && options.signal.reason?.name === "AbortError")
      throw error;
    if (options.signal?.reason?.name === "TimeoutError") {
      throw new Error("A operação demorou mais que o esperado. Tente novamente.");
    }
    throw new Error(
      "Não foi possível concluir a operação. Verifique a conexão e tente novamente.",
    );
  }
  if (!response.ok) {
    throw new Error(
      extractApiErrorMessage(await response.json().catch(() => null), fallback),
    );
  }
  return response;
}

export async function importActivity(
  file: File,
  signal: AbortSignal,
): Promise<ImportedActivity> {
  if (process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser") {
    try {
      const { readDocumentInBrowser } = await import("./document-browser");
      return await readDocumentInBrowser(file, signal);
    } catch (error) {
      if (signal.aborted || error instanceof AppError) throw error;
      throw new Error(
        "Não foi possível importar. Você também pode colar o texto da atividade.",
      );
    }
  }

  const form = new FormData();
  form.set("file", file);
  const fallback =
    "Não foi possível importar. Você também pode colar o texto da atividade.";
  const response = await requestDocument(
    "/api/extract",
    {
      method: "POST",
      body: form,
      signal: AbortSignal.any([signal, AbortSignal.timeout(35_000)]),
    },
    fallback,
  );
  const parsed = extractedSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error(fallback);
  return parsed.data;
}

async function requestExport(
  result: AdaptResult,
  format: ExportFormat,
  fallback: string,
) {
  const { title, passage, instructions, questions, highlightWords } = result.activity;
  const response = await requestDocument(
    "/api/export",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: { title, passage, instructions, questions, highlightWords },
        profileId: result.profile.id,
        format,
        formattedOnly: result.formattedOnly,
      }),
      signal: AbortSignal.timeout(35_000),
    },
    fallback,
  );
  return response.blob();
}

export async function downloadActivity(result: AdaptResult, format: ExportFormat) {
  const fallback = "Não foi possível gerar o arquivo. Você também pode copiar o texto.";
  let blob: Blob;
  if (process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser") {
    try {
      const { exportDocumentInBrowser } = await import("./document-browser");
      blob = await exportDocumentInBrowser(result, format);
    } catch {
      throw new Error(fallback);
    }
  } else {
    blob = await requestExport(result, format, fallback);
  }
  if (blob.type !== (format === "pdf" ? "application/pdf" : DOCX_MIME_TYPE) || !blob.size)
    throw new Error(fallback);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `atividade-adapta-mais.${format}`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
