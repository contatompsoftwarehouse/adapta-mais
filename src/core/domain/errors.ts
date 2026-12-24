export type ErrorCode =
  | "AI_QUOTA_EXCEEDED"
  | "AI_QUOTA_UNAVAILABLE"
  | "VALIDATION_ERROR"
  | "UNSUPPORTED_FILE"
  | "FILE_TOO_LARGE"
  | "FILE_READ_ERROR"
  | "DOCUMENT_WITHOUT_TEXT"
  | "AI_PROVIDER_ERROR"
  | "EXPORT_ERROR";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: ErrorCode,
    public readonly httpStatus: number,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, "VALIDATION_ERROR", 400);
  }
}

export class UnsupportedFileError extends AppError {
  constructor(detail: string) {
    super(
      `Formato não suportado (${detail}). Envie um arquivo PDF ou Word (.docx).`,
      "UNSUPPORTED_FILE",
      415,
    );
  }
}

export class FileTooLargeError extends AppError {
  constructor(maxMegabytes: number) {
    super(`O arquivo excede o limite de ${maxMegabytes} MB.`, "FILE_TOO_LARGE", 413);
  }
}

export class FileReadError extends AppError {
  constructor(cause?: unknown) {
    super(
      "Não foi possível ler o arquivo. Ele pode estar corrompido ou protegido por senha.",
      "FILE_READ_ERROR",
      422,
      { cause },
    );
  }
}

export class DocumentWithoutTextError extends AppError {
  constructor() {
    super(
      "Não encontramos texto neste arquivo. Se for um PDF escaneado (só imagem), digite o texto ou envie uma versão com texto selecionável.",
      "DOCUMENT_WITHOUT_TEXT",
      422,
    );
  }
}

export class AiQuotaError extends AppError {
  constructor(readonly retryAfter: number) {
    super(
      "O limite de uso da IA foi atingido. Tente mais tarde ou use Só formatar.",
      "AI_QUOTA_EXCEEDED",
      429,
    );
  }
}

export class AiProviderError extends AppError {
  constructor(cause?: unknown) {
    super("Falha ao adaptar a atividade com a IA.", "AI_PROVIDER_ERROR", 502, { cause });
  }
}

export class ExportError extends AppError {
  constructor(cause?: unknown) {
    super("Falha ao gerar o arquivo de saída.", "EXPORT_ERROR", 500, { cause });
  }
}
