import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/core/domain/activity-limits";
import { FileTooLargeError, ValidationError } from "@/core/domain/errors";
import { toErrorResponse } from "../error-response";
import {
  documentsInBrowserResponse,
  PRIVATE_HEADERS,
  readBoundedBody,
} from "../request-body";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser")
    return documentsInBrowserResponse();
  try {
    if (
      !request.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("multipart/form-data;")
    ) {
      throw new ValidationError("Selecione um arquivo para importar.");
    }
    const body = await readBoundedBody(
      request,
      MAX_UPLOAD_BYTES + 16 * 1024,
      new FileTooLargeError(MAX_UPLOAD_MB),
    );
    const formData = await body.formData().catch(() => null);
    const files = formData?.getAll("file");
    if (files?.length !== 1 || !(files[0] instanceof File)) {
      throw new ValidationError("Selecione um único arquivo PDF ou Word (.docx).");
    }
    const file = files[0];
    if (file.size > MAX_UPLOAD_BYTES) throw new FileTooLargeError(MAX_UPLOAD_MB);
    const { extractDocumentText } =
      await import("@/infrastructure/documents/extract-document");
    const result = await extractDocumentText.execute(
      new Uint8Array(await file.arrayBuffer()),
    );
    return Response.json(result, { headers: PRIVATE_HEADERS });
  } catch (error) {
    return toErrorResponse(error);
  }
}
