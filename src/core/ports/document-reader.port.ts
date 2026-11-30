import type { DocumentType } from "../domain/document-type";

export interface DocumentReadResult {
  readonly text: string;
  readonly warnings: readonly string[];
}

export interface DocumentReader {
  readonly type: DocumentType;
  read(bytes: Uint8Array): Promise<DocumentReadResult>;
}
