import { sourceActivityStructure } from "../domain/activity-patterns";
import { optionLetter } from "../domain/activity-outline";
import {
  MAX_INPUT_CHARS,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
} from "../domain/activity-limits";
import { detectDocumentType, type DocumentType } from "../domain/document-type";
import {
  AppError,
  DocumentWithoutTextError,
  FileReadError,
  FileTooLargeError,
  UnsupportedFileError,
  ValidationError,
} from "../domain/errors";
import { normalizeExtractedText } from "../domain/text-normalizer";
import type { DocumentReader, DocumentReadResult } from "../ports/document-reader.port";

export interface ExtractedDocument extends DocumentReadResult {
  readonly origin: DocumentType;
}

function qualityWarnings(text: string): string[] {
  const warnings: string[] = [];
  const { questions } = sourceActivityStructure(text);
  if (
    questions.some(
      (question, index) =>
        index > 0 && question.number !== questions[index - 1].number + 1,
    )
  ) {
    warnings.push(
      "A numeração das questões tem lacunas, repetições ou reinícios. Compare com o original.",
    );
  }
  if (
    questions.some(({ options }) =>
      options.some(({ label }, index) => label.toLowerCase() !== optionLetter(index)),
    )
  ) {
    warnings.push(
      "A sequência de alternativas parece incompleta ou fora de ordem. Compare com o original.",
    );
  }
  if (/[\uFFFD\u0000\uE000-\uF8FF]/.test(text)) {
    warnings.push("Alguns caracteres podem estar ilegíveis. Compare com o original.");
  }
  return warnings;
}

export class ExtractDocumentTextUseCase {
  constructor(private readonly readers: readonly DocumentReader[]) {}

  async execute(bytes: Uint8Array): Promise<ExtractedDocument> {
    if (!bytes.byteLength) throw new ValidationError("O arquivo está vazio.");
    if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new FileTooLargeError(MAX_UPLOAD_MB);
    const type = detectDocumentType(bytes);
    if (type === "ole") {
      const utf16 = new TextDecoder("utf-16le");
      if (
        utf16.decode(bytes).includes("EncryptedPackage") ||
        utf16.decode(bytes.subarray(1)).includes("EncryptedPackage")
      ) {
        throw new ValidationError(
          "O documento está protegido por senha. Envie uma cópia desbloqueada.",
        );
      }
      throw new UnsupportedFileError("o formato antigo .doc não é compatível");
    }
    const reader = this.readers.find((candidate) => candidate.type === type);
    if (!reader || !type)
      throw new UnsupportedFileError("conteúdo inválido ou desconhecido");

    let result: DocumentReadResult;
    try {
      result = await reader.read(bytes);
    } catch (error) {
      throw error instanceof AppError ? error : new FileReadError(error);
    }
    const text = normalizeExtractedText(result.text);
    if (!text) throw new DocumentWithoutTextError();
    if (text.length > MAX_INPUT_CHARS * 4) {
      throw new ValidationError(
        "O documento tem texto demais. Envie apenas o trecho da atividade.",
      );
    }

    return {
      text,
      origin: type,
      warnings: [...result.warnings, ...qualityWarnings(text)],
    };
  }
}
