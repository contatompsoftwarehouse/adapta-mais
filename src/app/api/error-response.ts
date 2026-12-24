import { NextResponse } from "next/server";
import { AiQuotaError, AppError } from "@/core/domain/errors";
import { PRIVATE_HEADERS } from "./request-body";

export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    const headers = new Headers(PRIVATE_HEADERS);
    if (error instanceof AiQuotaError)
      headers.set("Retry-After", String(error.retryAfter));
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.httpStatus, headers },
    );
  }

  console.error("[UNEXPECTED_ERROR]");
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Erro interno inesperado." } },
    { status: 500, headers: PRIVATE_HEADERS },
  );
}
