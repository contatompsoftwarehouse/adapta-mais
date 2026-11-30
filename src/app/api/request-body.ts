import { AppError, ValidationError } from "@/core/domain/errors";

export function documentsInBrowserResponse() {
  return Response.json(
    {
      error: {
        code: "DOCUMENTS_IN_BROWSER",
        message: "Nesta implantação, use o navegador para importar e exportar arquivos.",
      },
    },
    { status: 501, headers: PRIVATE_HEADERS },
  );
}

export const PRIVATE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function readBoundedBody(
  request: Request,
  limit: number,
  overflow: AppError,
) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    throw new AppError(
      "Envie a atividade pela página do Adapta+.",
      "VALIDATION_ERROR",
      403,
    );
  }
  if (Number(request.headers.get("content-length")) > limit) throw overflow;
  const reader = request.body?.getReader();
  if (!reader) throw new ValidationError("Envie os dados da atividade.");

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => undefined);
        throw overflow;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Response(body, { headers: request.headers });
}

export async function readJson(request: Request, limit: number) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json")
    throw new ValidationError("Envie os dados em JSON.");
  const body = await readBoundedBody(
    request,
    limit,
    new AppError("O conteúdo excede o limite permitido.", "VALIDATION_ERROR", 413),
  );
  return body.json().catch(() => null) as Promise<unknown>;
}
